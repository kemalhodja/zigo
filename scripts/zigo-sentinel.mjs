/* global console, process, fetch, AbortSignal */

/**
 * Zigo 7/24 Uzman Denetçi (Sentinel Bot)
 *
 * Read-only production health, security gate, content quality, and business-rule
 * monitor. Never mutates production DB rows or deploys code.
 *
 * Modes:
 *   --mode=pulse   Fast hourly check (~10s). Alerts Telegram ONLY on errors/warnings.
 *   --mode=deep    Full daily audit (09:00 TR). Always sends a concise Telegram digest.
 *
 * Optional flags:
 *   --dry-run      Print Telegram message to stdout instead of calling Telegram API.
 *   --out=<path>   Write structured JSON report (default: sentinel-report.json).
 *   --checks=<p>   Optional JSON file with CI step statuses (typecheck/lint/unit/audit).
 *
 * Env vars:
 *   ZIGO_SENTINEL_BASE_URL   Target origin (default: https://www.zigo.com.tr)
 *   TELEGRAM_BOT_TOKEN       Telegram Bot API token from @BotFather
 *   TELEGRAM_CHAT_ID         Destination Telegram chat/user/group ID
 *   GEMINI_API_KEY           (Optional) Adds concise Turkish AI expert triage notes
 *   ZIGO_GEMINI_MODEL        (Optional) Defaults to gemini-2.5-flash
 *   NEXT_PUBLIC_SUPABASE_URL (Optional) Enables full-table discoverable post audit
 *   SUPABASE_SERVICE_ROLE_KEY(Optional) Read-only REST audit on social_posts
 */

import { existsSync, readFileSync, writeFileSync } from "node:fs";

const args = new Map(
  process.argv.slice(2).map((arg) => {
    const clean = arg.replace(/^--/, "");
    const eq = clean.indexOf("=");
    return eq === -1 ? [clean, "true"] : [clean.slice(0, eq), clean.slice(eq + 1)];
  }),
);

const MODE = args.get("mode") === "deep" ? "deep" : "pulse";
const DRY_RUN = args.get("dry-run") === "true";
const OUT_PATH = args.get("out") || "sentinel-report.json";
const CHECKS_PATH = args.get("checks") || "";
const BASE_URL = (process.env.ZIGO_SENTINEL_BASE_URL || "https://www.zigo.com.tr").replace(/\/+$/, "");

const TIMEOUT_MS = 15_000;
const AD_SIGNATURES = [
  "pagead2.googlesyndication.com",
  "securepubads.g.doubleclick.net",
  "adservice.google.com",
  "admob.googleapis.com",
];
const FORBIDDEN_BRAND_PATTERNS = [
  { label: "Anonim Şirketi", regex: /anonim\s+şirketi/i },
  { label: "A.Ş. (Zigo)", regex: /zigo[^<\n]{0,40}\bA\.Ş\./i },
];
const ALLOWED_HIGH_PACKAGES = new Set([
  "@capacitor/cli",
  "native-run",
  "plist",
  "simple-plist",
  "xcode",
]);

/** @type {Array<{ level: "critical" | "warning" | "info", area: string, message: string, detail?: string }>} */
const findings = [];
/** @type {Record<string, unknown>} */
const metrics = {
  mode: MODE,
  baseUrl: BASE_URL,
  checkedAt: new Date().toISOString(),
};

function addFinding(level, area, message, detail = "") {
  findings.push({ level, area, message, ...(detail ? { detail } : {}) });
}

function escapeHtml(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function extractTitle(html) {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return m ? m[1].replace(/\s+/g, " ").trim() : "";
}

async function timedFetch(url, init = {}) {
  const started = Date.now();
  const res = await fetch(url, {
    redirect: "manual",
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      "user-agent": "ZigoSentinel/1.0 (+https://www.zigo.com.tr)",
      ...(init.headers || {}),
    },
    ...init,
  });
  const latencyMs = Date.now() - started;
  return { res, latencyMs };
}

async function checkHtmlRoute(path, { expect200 = false, checkBrand = false, checkAds = false, checkZigo50 = false, checkTitleDup = true } = {}) {
  const url = `${BASE_URL}${path}`;
  try {
    const { res, latencyMs } = await timedFetch(url);
    metrics[`route:${path}`] = { status: res.status, latencyMs };

    if (res.status >= 500) {
      addFinding("critical", path, `Sunucu hatası (${res.status})`, `${latencyMs}ms`);
      return null;
    }
    if (expect200 && res.status !== 200) {
      addFinding("critical", path, `Beklenen 200 yerine ${res.status} döndü`, `${latencyMs}ms`);
      return null;
    }
    if (latencyMs > 5000) {
      addFinding("warning", path, `Yavaş yanıt (${latencyMs}ms)`, "Eşik: 5000ms");
    }
    if (res.status !== 200) return null;

    const html = await res.text();
    const title = extractTitle(html);

    if (checkTitleDup && /\|\s*Zigo\s*\|\s*Zigo/i.test(title)) {
      addFinding("warning", path, "Çift '| Zigo | Zigo' sayfa başlığı", title);
    }
    if (checkAds) {
      for (const sig of AD_SIGNATURES) {
        if (html.toLowerCase().includes(sig)) {
          addFinding("critical", path, `Reklam politikası ihlali: ${sig}`, "Zigo No-Ads kuralı");
        }
      }
    }
    if (checkBrand) {
      for (const item of FORBIDDEN_BRAND_PATTERNS) {
        if (item.regex.test(html)) {
          addFinding("warning", path, `Kaldırılması gereken ifade bulundu: ${item.label}`);
        }
      }
    }
    if (checkZigo50 && !/ZIGO50/i.test(html) && !/%50/.test(html)) {
      addFinding("warning", path, "Fiyat sayfasında ZIGO50 / %50 indirimi görünmüyor");
    }
    return html;
  } catch (err) {
    addFinding("critical", path, "Sayfaya ulaşılamadı", err instanceof Error ? err.message : String(err));
    return null;
  }
}

async function checkAuthGate(path, body = {}) {
  try {
    const { res } = await timedFetch(`${BASE_URL}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    metrics[`gate:${path}`] = res.status;
    if (res.status !== 401 && res.status !== 403) {
      addFinding("critical", path, `Yetkisiz POST güvenlik kapısı açık (${res.status})`, "Beklenen: 401/403");
    }
  } catch (err) {
    addFinding("warning", path, "Güvenlik kapısı test edilemedi", err instanceof Error ? err.message : String(err));
  }
}

async function checkHealthApi() {
  try {
    const { res, latencyMs } = await timedFetch(`${BASE_URL}/api/health`);
    metrics.healthApi = { status: res.status, latencyMs };
    if (res.status !== 200) {
      addFinding("critical", "/api/health", `Health API sağlıksız (${res.status})`);
      return;
    }
    const json = await res.json().catch(() => null);
    if (!json || json.status === "error" || json.ok === false) {
      addFinding("critical", "/api/health", "Health API hata JSON döndürdü", JSON.stringify(json));
    }
  } catch (err) {
    addFinding("critical", "/api/health", "Health API yanıt vermedi", err instanceof Error ? err.message : String(err));
  }
}

function parseMediaUrls(tile) {
  const raw = tile?.mediaUrl;
  if (!raw) return [];
  if (tile.mediaType === "carousel") {
    try {
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.filter((x) => typeof x === "string") : [];
    } catch {
      return [];
    }
  }
  return typeof raw === "string" ? [raw] : [];
}

async function checkExploreApi() {
  const maxPages = MODE === "deep" ? 5 : 1;
  const seenIds = new Set();
  const sampleUrls = [];
  let branchPackCount = 0;
  let duplicateCount = 0;
  let totalLoaded = 0;
  let firstCarouselId = null;

  for (let page = 0; page < maxPages; page += 1) {
    const offset = page * 30;
    try {
      const { res, latencyMs } = await timedFetch(`${BASE_URL}/api/explore?limit=30&offset=${offset}&format=all`);
      if (page === 0) metrics.exploreApi = { status: res.status, latencyMs };
      if (res.status !== 200) {
        addFinding("critical", "/api/explore", `Keşfet API hatası (${res.status})`, `offset=${offset}`);
        break;
      }
      const data = await res.json();
      const tiles = Array.isArray(data?.tiles) ? data.tiles : [];
      if (page === 0 && tiles.length === 0) {
        addFinding("critical", "/api/explore", "Keşfet ilk sayfası boş döndü");
        break;
      }
      for (const t of tiles) {
        totalLoaded += 1;
        if (seenIds.has(t.id)) duplicateCount += 1;
        seenIds.add(t.id);
        if (t.mediaType === "carousel" && !firstCarouselId) firstCarouselId = t.id;
        const urls = parseMediaUrls(t);
        for (const u of urls) {
          if (u.includes("/community/branch-pack/")) branchPackCount += 1;
          if (sampleUrls.length < (MODE === "deep" ? 30 : 10) && /^https?:\/\//i.test(u)) {
            sampleUrls.push(u);
          }
        }
      }
      if (!data?.hasMore || tiles.length === 0) break;
    } catch (err) {
      addFinding("critical", "/api/explore", "Keşfet API zaman aşımı/hatası", err instanceof Error ? err.message : String(err));
      break;
    }
  }

  metrics.exploreLoaded = totalLoaded;
  metrics.exploreDuplicates = duplicateCount;
  metrics.exploreBranchPackLeaks = branchPackCount;

  if (branchPackCount > 0) {
    addFinding("critical", "Keşfet", `Eski branch-pack sızıntısı tespit edildi (${branchPackCount} görsel)`);
  }
  if (duplicateCount > 0) {
    addFinding("warning", "Keşfet", `Tekrarlayan gönderi tespit edildi (${duplicateCount} adet)`);
  }

  // Verify area-name search returns real matches (catches RPC/API regressions)
  try {
    const { res } = await timedFetch(`${BASE_URL}/api/explore?limit=30&offset=0&q=AYT%20Matematik`);
    if (res.status === 200) {
      const json = await res.json();
      const count = Array.isArray(json?.tiles) ? json.tiles.length : 0;
      metrics.searchAytMatCount = count;
      if (count < 5) {
        addFinding("warning", "Keşfet Arama", `"AYT Matematik" araması beklenenden az sonuç döndürdü (${count})`, "Beklenen: >= 5");
      }
    }
  } catch (err) {
    addFinding("warning", "Keşfet Arama", "Alan arama testi başarısız", err instanceof Error ? err.message : String(err));
  }

  // Probe sampled image URLs for broken links (HTTP 404/403/500)
  let brokenImages = 0;
  await Promise.all(
    sampleUrls.map(async (url) => {
      try {
        const { res } = await timedFetch(url, { method: "HEAD" });
        if (!res.ok) {
          const fallback = await timedFetch(url, { method: "GET", headers: { range: "bytes=0-15" } });
          if (!fallback.res.ok && fallback.res.status !== 206) brokenImages += 1;
        }
      } catch {
        brokenImages += 1;
      }
    }),
  );
  metrics.sampledImages = sampleUrls.length;
  metrics.brokenImages = brokenImages;
  if (brokenImages > 0) {
    addFinding("critical", "Görsel CDN", `${brokenImages}/${sampleUrls.length} örnek görsel yüklenemedi`);
  }

  // Deep check: inspect 1 carousel post detail page
  if (MODE === "deep" && firstCarouselId) {
    await checkHtmlRoute(`/post/${firstCarouselId}?feed=explore`, { expect200: true, checkTitleDup: true });
  }
}

async function checkSupabaseReadOnly() {
  const sbUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");
  const sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (MODE !== "deep" || !sbUrl || !sbKey) return;

  try {
    const queryUrl = `${sbUrl}/rest/v1/social_posts?select=id,title,media_url,area_id,followers_only,author:users!author_id(role,is_verified)&is_discoverable=eq.true&limit=1000`;
    const { res } = await timedFetch(queryUrl, {
      headers: {
        apikey: sbKey,
        authorization: `Bearer ${sbKey}`,
      },
    });
    if (!res.ok) {
      addFinding("warning", "Supabase REST", `Salt-okunur içerik denetimi atlandı (${res.status})`);
      return;
    }
    const rows = await res.json();
    if (!Array.isArray(rows)) return;

    const branchPack = rows.filter((r) => String(r.media_url || "").includes("branch-pack")).length;
    const studentLeaks = rows.filter((r) => r.author?.role === "student" || r.author?.role === "parent").length;
    const followersOnlyLeaks = rows.filter((r) => r.followers_only === true).length;
    const nullArea = rows.filter((r) => r.area_id == null).length;
    const v4Count = rows.filter((r) => String(r.media_url || "").includes("v4-editorial")).length;

    metrics.dbDiscoverable = { total: rows.length, v4Count, branchPack, studentLeaks, followersOnlyLeaks, nullArea };

    if (branchPack > 0) addFinding("critical", "Veritabanı", `${branchPack} adet branch-pack kaydı is_discoverable=true!`);
    if (studentLeaks > 0) addFinding("critical", "Gizlilik Kuralı", `${studentLeaks} öğrenci/veli gönderisi Keşfet'e açık!`);
    if (followersOnlyLeaks > 0) addFinding("critical", "Gizlilik Kuralı", `${followersOnlyLeaks} takipçi-özel gönderi Keşfet'e açık!`);
    if (nullArea > 0) addFinding("warning", "Veritabanı", `${nullArea} keşfet gönderisinde area_id boş`);
  } catch (err) {
    addFinding("warning", "Supabase REST", "Veritabanı denetimi hata verdi", err instanceof Error ? err.message : String(err));
  }
}

function checkCiChecksFile() {
  if (!CHECKS_PATH || !existsSync(CHECKS_PATH)) return;
  try {
    const ci = JSON.parse(readFileSync(CHECKS_PATH, "utf8"));
    metrics.ci = ci;
    for (const key of ["typecheck", "lint", "unit", "auditAll"]) {
      if (ci[key] && ci[key] !== "success") {
        addFinding("critical", `CI: ${key}`, `${key} kontrolü başarısız oldu (${ci[key]})`);
      }
    }
    if (ci.npmAuditPath && existsSync(ci.npmAuditPath)) {
      const auditJson = JSON.parse(readFileSync(ci.npmAuditPath, "utf8"));
      const vulns = auditJson.vulnerabilities || {};
      const criticals = Object.keys(vulns).filter((k) => vulns[k]?.severity === "critical");
      const newHighs = Object.keys(vulns).filter(
        (k) => vulns[k]?.severity === "high" && !ALLOWED_HIGH_PACKAGES.has(k),
      );
      metrics.npmAudit = auditJson.metadata?.vulnerabilities || {};
      if (criticals.length > 0) {
        addFinding("critical", "Güvenlik (npm)", `Yeni kritik bağımlılık açığı: ${criticals.join(", ")}`);
      }
      if (newHighs.length > 0) {
        addFinding("warning", "Güvenlik (npm)", `Yeni yüksek bağımlılık açığı: ${newHighs.join(", ")}`);
      }
    }
  } catch (err) {
    addFinding("warning", "CI Raporu", "CI çıktı dosyası okunamadı", err instanceof Error ? err.message : String(err));
  }
}

async function generateAiTriage() {
  const apiKey = process.env.GEMINI_API_KEY || "";
  if (MODE !== "deep" || !apiKey || findings.length === 0) return "";
  const model = process.env.ZIGO_GEMINI_MODEL || "gemini-2.5-flash";
  const prompt = [
    "Sen Zigo eğitim sosyal ağının kıdemli mühendis ve güvenlik denetçisisin.",
    "Aşağıdaki otomatik denetim bulgularını Türkçe, kısa, net ve öncelik sırasıyla en fazla 3 madde halinde özetle. Öneri ver, kod yazma.",
    JSON.stringify({ findings, metrics }, null, 2),
  ].join("\n\n");

  try {
    const { res } = await timedFetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: 280, temperature: 0.2 },
        }),
      },
    );
    if (!res.ok) return "";
    const json = await res.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    return String(text).trim().slice(0, 800);
  } catch {
    return "";
  }
}

function buildTelegramMessage(aiSummary) {
  const criticalCount = findings.filter((f) => f.level === "critical").length;
  const warningCount = findings.filter((f) => f.level === "warning").length;
  const headerIcon = criticalCount > 0 ? "🔴" : warningCount > 0 ? "🟡" : "✅";
  const modeLabel = MODE === "deep" ? "Günlük Uzman Raporu" : "Saatlik Nöbet Uyarısı";
  const trTime = new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul",
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date());

  const lines = [
    `${headerIcon} <b>Zigo Sentinel — ${escapeHtml(modeLabel)}</b>`,
    `🕒 ${escapeHtml(trTime)} (TR) · <code>${escapeHtml(BASE_URL)}</code>`,
    "",
  ];

  if (findings.length === 0) {
    lines.push("Tüm canlı kontroller, güvenlik kapıları ve içerik kuralları <b>temiz</b> geçti.");
  } else {
    lines.push(`<b>Bulgu özeti:</b> ${criticalCount} kritik · ${warningCount} uyarı`);
    lines.push("");
    for (const f of findings.slice(0, 15)) {
      const icon = f.level === "critical" ? "🔴" : f.level === "warning" ? "🟡" : "ℹ️";
      lines.push(`${icon} <b>[${escapeHtml(f.area)}]</b> ${escapeHtml(f.message)}${f.detail ? `\n    <i>${escapeHtml(f.detail)}</i>` : ""}`);
    }
    if (findings.length > 15) {
      lines.push(`… ve ${findings.length - 15} ek bulgu (GitHub Actions raporuna bakın).`);
    }
  }

  lines.push("");
  const summaryParts = [];
  if (typeof metrics.exploreLoaded === "number") summaryParts.push(`Keşfet: ${metrics.exploreLoaded} kart`);
  if (typeof metrics.sampledImages === "number") summaryParts.push(`Görsel: ${metrics.sampledImages - Number(metrics.brokenImages || 0)}/${metrics.sampledImages} OK`);
  if (typeof metrics.searchAytMatCount === "number") summaryParts.push(`AYT Mat arama: ${metrics.searchAytMatCount}`);
  if (metrics.dbDiscoverable?.total) summaryParts.push(`DB keşfet: ${metrics.dbDiscoverable.total} (v4: ${metrics.dbDiscoverable.v4Count})`);
  if (metrics.npmAudit) summaryParts.push(`npm: C=${metrics.npmAudit.critical ?? 0} H=${metrics.npmAudit.high ?? 0}`);
  if (summaryParts.length > 0) {
    lines.push(`📊 ${escapeHtml(summaryParts.join(" · "))}`);
  }

  if (aiSummary) {
    lines.push("");
    lines.push("🤖 <b>Uzman Yorumu</b>");
    lines.push(escapeHtml(aiSummary));
  }

  if (process.env.GITHUB_SERVER_URL && process.env.GITHUB_REPOSITORY && process.env.GITHUB_RUN_ID) {
    const runUrl = `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`;
    lines.push("");
    lines.push(`🔗 <a href="${escapeHtml(runUrl)}">Çalışma detayını aç</a>`);
  }

  return lines.join("\n");
}

async function sendTelegram(htmlText) {
  const token = process.env.TELEGRAM_BOT_TOKEN || "";
  const chatId = process.env.TELEGRAM_CHAT_ID || "";
  if (DRY_RUN) {
    console.log("=== TELEGRAM DRY RUN ===\n" + htmlText);
    return;
  }
  if (!token || !chatId) {
    console.log("INFO: TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID not set — skipping Telegram delivery.");
    return;
  }

  const chunks = [];
  let remaining = htmlText;
  while (remaining.length > 3800) {
    const splitAt = remaining.lastIndexOf("\n", 3800);
    const cut = splitAt > 500 ? splitAt : 3800;
    chunks.push(remaining.slice(0, cut));
    remaining = remaining.slice(cut).trimStart();
  }
  if (remaining) chunks.push(remaining);

  for (const text of chunks) {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      console.error(`TELEGRAM_SEND_ERROR status=${res.status}: ${errBody}`);
      throw new Error(`Telegram API returned ${res.status}`);
    }
  }
  console.log(`TELEGRAM_SENT chunks=${chunks.length}`);
}

async function main() {
  console.log(`ZIGO_SENTINEL start mode=${MODE} base=${BASE_URL}`);

  await Promise.all([
    checkHealthApi(),
    checkHtmlRoute("/", { expect200: true, checkBrand: true, checkAds: true }),
    checkHtmlRoute("/explore", { expect200: false, checkBrand: true, checkAds: true }),
    checkHtmlRoute("/pricing", { expect200: true, checkBrand: true, checkZigo50: true }),
    checkHtmlRoute("/rooms", { expect200: false }),
    checkHtmlRoute("/games", { expect200: false }),
    checkAuthGate("/api/streak/track", {}),
    checkAuthGate("/api/private-lessons/posts", { title: "probe" }),
    checkExploreApi(),
  ]);

  await checkSupabaseReadOnly();
  checkCiChecksFile();

  const criticalCount = findings.filter((f) => f.level === "critical").length;
  const warningCount = findings.filter((f) => f.level === "warning").length;
  const aiSummary = await generateAiTriage();

  const report = {
    mode: MODE,
    ok: criticalCount === 0,
    criticalCount,
    warningCount,
    metrics,
    findings,
    ...(aiSummary ? { aiSummary } : {}),
  };

  writeFileSync(OUT_PATH, JSON.stringify(report, null, 2), "utf8");
  console.log(`SENTINEL_REPORT written=${OUT_PATH} critical=${criticalCount} warning=${warningCount}`);

  // Hourly pulse alerts Telegram ONLY on issues (zero spam when green); deep ALWAYS sends daily digest
  const shouldNotify = MODE === "deep" || criticalCount > 0 || warningCount > 0 || DRY_RUN;
  if (shouldNotify) {
    const msg = buildTelegramMessage(aiSummary);
    await sendTelegram(msg);
  } else {
    console.log("PULSE_CLEAN: Skipping Telegram notification.");
  }

  if (criticalCount > 0 && !DRY_RUN) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("SENTINEL_FATAL:", err);
  process.exit(1);
});
