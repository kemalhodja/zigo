/* global console, process */

/**
 * seed-100-teacher-posts.mjs
 *
 * Generates 100 original, high-craft, curriculum-aligned WebP visuals (1080x1080)
 * across 20 existing verified teacher accounts (5 posts per teacher), uploads them
 * to Supabase Storage (`social-media/community/teacher-pack/`), and inserts the
 * corresponding `social_posts` idempotently.
 */

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

const root = process.cwd();

function loadEnvFile(name) {
  const filePath = join(root, name);
  if (!existsSync(filePath)) return;
  for (const line of readFileSync(filePath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const separator = trimmed.indexOf("=");
    if (separator === -1) continue;
    const key = trimmed.slice(0, separator).trim();
    const value = trimmed.slice(separator + 1).trim().replace(/^['"]|['"]$/g, "");
    if (!process.env[key]) process.env[key] = value;
  }
}

for (const file of [
  ".env.vercel.production",
  ".env.local",
  ".env.production.local",
  ".env",
]) {
  loadEnvFile(file);
}

const TEACHER_EMAILS = {
  teacher_mat_lgs: "elif.karahan.mat@community.zigo.app",
  teacher_mat_yks: "kerem.demirci.yks@community.zigo.app",
  teacher_turkce: "zeynep.aksoy.tr@community.zigo.app",
  teacher_fen: "murat.yildirim.fen@community.zigo.app",
  teacher_fizik: "caner.ozkan.fizik@community.zigo.app",
  teacher_biyoloji: "selin.tunc.bio@community.zigo.app",
  teacher_pdr: "deniz.aydin.pdr@community.zigo.app",
  teacher_ingilizce: "melis.korkmaz.eng@community.zigo.app",
  teacher_kimya: "burak.ertas.kimya@community.zigo.app",
  teacher_edebiyat: "ayse.kilic.edeb@community.zigo.app",
  teacher_tarih: "serkan.polat.tarih@community.zigo.app",
  teacher_cografya: "gamze.ozturk.cog@community.zigo.app",
  teacher_sinif: "esra.demirbas.ilkokul@community.zigo.app",
  teacher_bilisim: "emre.yaman.kod@community.zigo.app",
  teacher_geometri: "tolga.avci.geo@community.zigo.app",
  teacher_felsefe: "pelin.eren.felsefe@community.zigo.app",
  teacher_almanca: "hakan.uzun.de@community.zigo.app",
  teacher_kpss: "sinan.acar.kpss@community.zigo.app",
  teacher_muzik: "dilara.san.muzik@community.zigo.app",
  teacher_ozelegitim: "nihal.kaya.ozel@community.zigo.app",
};

const PALETTES = {
  indigo: { bg1: "#1e1b4b", bg2: "#4338ca", accent: "#a5b4fc", pill: "#312e81" },
  emerald: { bg1: "#064e3b", bg2: "#059669", accent: "#6ee7b7", pill: "#065f46" },
  amber: { bg1: "#78350f", bg2: "#d97706", accent: "#fcd34d", pill: "#92400e" },
  sky: { bg1: "#0c4a6e", bg2: "#0284c7", accent: "#7dd3fc", pill: "#075985" },
  rose: { bg1: "#881337", bg2: "#e11d48", accent: "#fda4af", pill: "#9f1239" },
  violet: { bg1: "#4c1d95", bg2: "#7c3aed", accent: "#c4b5fd", pill: "#5b21b6" },
  slate: { bg1: "#0f172a", bg2: "#334155", accent: "#94a3b8", pill: "#1e293b" },
  teal: { bg1: "#134e4a", bg2: "#0d9488", accent: "#5eead4", pill: "#115e59" },
};

function escapeXml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapText(text, maxChars) {
  const words = String(text ?? "").split(/\s+/).filter(Boolean);
  const lines = [];
  let current = "";
  for (const w of words) {
    if ((current + " " + w).trim().length > maxChars && current) {
      lines.push(current.trim());
      current = w;
    } else {
      current = (current + " " + w).trim();
    }
  }
  if (current) lines.push(current.trim());
  return lines;
}

function slugifyPath(text) {
  return String(text)
    .toLowerCase()
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 64);
}

function hoursAgo(h) {
  return new Date(Date.now() - h * 60 * 60 * 1000).toISOString();
}

// ── High-Craft Visual Renderers ───────────────────────────────────────────────

async function renderCardWebp({ badge, title, bullets, footer, palette = "indigo" }) {
  const p = PALETTES[palette] ?? PALETTES.indigo;
  const titleLines = wrapText(title, 26).slice(0, 3);
  let y = 250;
  const titleSvg = titleLines
    .map((line) => {
      const el = `<text x="104" y="${y}" font-family="Segoe UI, Arial, sans-serif" font-size="46" font-weight="800" fill="#ffffff">${escapeXml(line)}</text>`;
      y += 58;
      return el;
    })
    .join("\n");

  const cardY = y + 28;
  const cardH = 955 - cardY - 64;
  let by = cardY + 62;
  const bulletsSvg = (bullets ?? [])
    .slice(0, 4)
    .map((b, idx) => {
      const lines = wrapText(b, 41).slice(0, 2);
      const cy = by - 10;
      const num = `<circle cx="158" cy="${cy}" r="20" fill="${p.bg2}"/><text x="158" y="${cy + 7}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="800" fill="#ffffff">${idx + 1}</text>`;
      const txt = lines
        .map((ln, i) => `<text x="198" y="${by + i * 34}" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="600" fill="#0f172a">${escapeXml(ln)}</text>`)
        .join("\n");
      by += Math.max(1, lines.length) * 34 + 34;
      return `${num}\n${txt}`;
    })
    .join("\n");

  const svg = `
  <svg width="1080" height="1080" viewBox="0 0 1080 1080" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${p.bg1}"/><stop offset="100%" stop-color="${p.bg2}"/></linearGradient></defs>
    <rect width="1080" height="1080" fill="url(#g)"/>
    <circle cx="960" cy="130" r="210" fill="#ffffff" opacity="0.06"/>
    <rect x="104" y="104" width="460" height="50" rx="25" fill="${p.pill}" stroke="${p.accent}" stroke-opacity="0.45" stroke-width="2"/>
    <text x="132" y="137" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="${p.accent}">${escapeXml(badge.toUpperCase())}</text>
    ${titleSvg}
    <rect x="96" y="${cardY}" width="888" height="${cardH}" rx="32" fill="#ffffff"/>
    ${bulletsSvg}
    <text x="104" y="1018" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="700" fill="${p.accent}">ZIGO ÖĞRETMEN REHBERİ • ${escapeXml(footer)}</text>
  </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 86 }).toBuffer();
}

async function renderFormulaWebp({ badge, title, formulas, note, footer, palette = "slate" }) {
  const p = PALETTES[palette] ?? PALETTES.slate;
  const titleLines = wrapText(title, 28).slice(0, 2);
  let y = 232;
  const titleSvg = titleLines
    .map((line) => {
      const el = `<text x="96" y="${y}" font-family="Segoe UI, Arial, sans-serif" font-size="44" font-weight="800" fill="#ffffff">${escapeXml(line)}</text>`;
      y += 56;
      return el;
    })
    .join("\n");

  let boxY = y + 26;
  const formulaBoxes = (formulas ?? [])
    .slice(0, 4)
    .map((f) => {
      const box = `
      <rect x="96" y="${boxY}" width="888" height="120" rx="22" fill="#0f172a" fill-opacity="0.58" stroke="${p.accent}" stroke-opacity="0.45" stroke-width="2"/>
      <text x="132" y="${boxY + 42}" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="700" fill="${p.accent}">${escapeXml(f.label)}</text>
      <text x="132" y="${boxY + 90}" font-family="Consolas, Courier New, monospace" font-size="32" font-weight="800" fill="#ffffff">${escapeXml(f.expr)}</text>`;
      boxY += 136;
      return box;
    })
    .join("\n");

  const svg = `
  <svg width="1080" height="1080" viewBox="0 0 1080 1080" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="fg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#090d16"/><stop offset="100%" stop-color="${p.bg2}"/></linearGradient></defs>
    <rect width="1080" height="1080" fill="url(#fg)"/>
    <rect x="96" y="102" width="460" height="50" rx="25" fill="#1e293b" stroke="${p.accent}" stroke-opacity="0.5" stroke-width="2"/>
    <text x="124" y="135" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="${p.accent}">${escapeXml(badge.toUpperCase())}</text>
    ${titleSvg}
    ${formulaBoxes}
    <rect x="96" y="${boxY + 8}" width="888" height="72" rx="18" fill="#ffffff" fill-opacity="0.12"/>
    <text x="126" y="${boxY + 52}" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="600" fill="#f8fafc">💡 ${escapeXml(note ?? "Formülü ezberleme, mantığını kur!")}</text>
    <text x="96" y="1018" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="700" fill="${p.accent}">ZIGO FORMÜL KARTI • ${escapeXml(footer)}</text>
  </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 86 }).toBuffer();
}

async function renderComparisonWebp({ badge, title, leftTitle, leftItems, rightTitle, rightItems, footer, palette = "indigo" }) {
  const p = PALETTES[palette] ?? PALETTES.indigo;
  const titleLines = wrapText(title, 28).slice(0, 2);
  let y = 235;
  const titleSvg = titleLines
    .map((line) => {
      const el = `<text x="96" y="${y}" font-family="Segoe UI, Arial, sans-serif" font-size="44" font-weight="800" fill="#ffffff">${escapeXml(line)}</text>`;
      y += 56;
      return el;
    })
    .join("\n");

  const topY = y + 26;
  const colH = 950 - topY - 76;
  const renderCol = (x, hdrColor, colTitle, items) => {
    let iy = topY + 125;
    const itemEls = (items ?? [])
      .slice(0, 4)
      .map((it) => {
        const lines = wrapText(it, 21).slice(0, 2);
        const t = lines
          .map((ln, i) => `<text x="${x + 30}" y="${iy + i * 32}" font-family="Segoe UI, Arial, sans-serif" font-size="23" font-weight="600" fill="#1e293b">${escapeXml(ln)}</text>`)
          .join("\n");
        const dotY = iy - 8;
        iy += Math.max(1, lines.length) * 32 + 28;
        return `<circle cx="${x + 16}" cy="${dotY}" r="5" fill="${hdrColor}"/>\n${t}`;
      })
      .join("\n");
    return `
      <rect x="${x}" y="${topY}" width="424" height="${colH}" rx="28" fill="#ffffff"/>
      <rect x="${x}" y="${topY}" width="424" height="76" rx="28" fill="${hdrColor}"/>
      <rect x="${x}" y="${topY + 48}" width="424" height="28" fill="${hdrColor}"/>
      <text x="${x + 212}" y="${topY + 48}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="25" font-weight="800" fill="#ffffff">${escapeXml(colTitle)}</text>
      ${itemEls}`;
  };

  const svg = `
  <svg width="1080" height="1080" viewBox="0 0 1080 1080" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="cg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${p.bg1}"/><stop offset="100%" stop-color="${p.bg2}"/></linearGradient></defs>
    <rect width="1080" height="1080" fill="url(#cg)"/>
    <rect x="96" y="102" width="460" height="50" rx="25" fill="${p.pill}" stroke="${p.accent}" stroke-opacity="0.45" stroke-width="2"/>
    <text x="124" y="135" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="${p.accent}">${escapeXml(badge.toUpperCase())}</text>
    ${titleSvg}
    ${renderCol(96, p.bg2, leftTitle, leftItems)}
    ${renderCol(560, "#0f172a", rightTitle, rightItems)}
    <circle cx="540" cy="${topY + 38}" r="28" fill="#fbbf24" stroke="#ffffff" stroke-width="4"/>
    <text x="540" y="${topY + 47}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="900" fill="#0f172a">VS</text>
    <text x="96" y="1016" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="700" fill="${p.accent}">ZIGO KARŞILAŞTIRMA • ${escapeXml(footer)}</text>
  </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 86 }).toBuffer();
}

async function renderTimelineWebp({ badge, title, steps, footer, palette = "teal" }) {
  const p = PALETTES[palette] ?? PALETTES.teal;
  const titleLines = wrapText(title, 26).slice(0, 2);
  let y = 232;
  const titleSvg = titleLines
    .map((line) => {
      const el = `<text x="96" y="${y}" font-family="Segoe UI, Arial, sans-serif" font-size="44" font-weight="800" fill="#ffffff">${escapeXml(line)}</text>`;
      y += 56;
      return el;
    })
    .join("\n");

  const cardY = y + 24;
  const cardH = 956 - cardY - 64;
  let sy = cardY + 62;
  const stepEls = (steps ?? [])
    .slice(0, 4)
    .map((st, idx) => {
      const descLines = wrapText(st.desc, 42).slice(0, 2);
      const lineConn = idx < 3 ? `<line x1="168" y1="${sy + 18}" x2="168" y2="${sy + 126}" stroke="${p.accent}" stroke-width="4" stroke-dasharray="6,6"/>` : "";
      const node = `
      ${lineConn}
      <circle cx="168" cy="${sy - 4}" r="24" fill="${p.bg2}"/>
      <text x="168" y="${sy + 4}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="800" fill="#ffffff">${idx + 1}</text>
      <text x="216" y="${sy - 10}" font-family="Segoe UI, Arial, sans-serif" font-size="25" font-weight="800" fill="${p.bg1}">${escapeXml(st.stepTitle)}</text>
      ${descLines.map((ln, li) => `<text x="216" y="${sy + 26 + li * 30}" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="500" fill="#334155">${escapeXml(ln)}</text>`).join("\n")}`;
      sy += 136;
      return node;
    })
    .join("\n");

  const svg = `
  <svg width="1080" height="1080" viewBox="0 0 1080 1080" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="tg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${p.bg1}"/><stop offset="100%" stop-color="${p.bg2}"/></linearGradient></defs>
    <rect width="1080" height="1080" fill="url(#tg)"/>
    <rect x="96" y="102" width="460" height="50" rx="25" fill="${p.pill}" stroke="${p.accent}" stroke-opacity="0.45" stroke-width="2"/>
    <text x="124" y="135" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="${p.accent}">${escapeXml(badge.toUpperCase())}</text>
    ${titleSvg}
    <rect x="96" y="${cardY}" width="888" height="${cardH}" rx="32" fill="#f8fafc"/>
    ${stepEls}
    <text x="96" y="1018" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="700" fill="${p.accent}">ZIGO ADIM ADIM • ${escapeXml(footer)}</text>
  </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 86 }).toBuffer();
}

async function renderQuoteTipWebp({ badge, bigStat, statLabel, quote, footer, palette = "rose" }) {
  const p = PALETTES[palette] ?? PALETTES.rose;
  const quoteLines = wrapText(quote, 28).slice(0, 5);
  let qy = 520;
  const quoteSvg = quoteLines
    .map((ln) => {
      const el = `<text x="110" y="${qy}" font-family="Segoe UI, Arial, sans-serif" font-size="38" font-weight="700" fill="#0f172a">${escapeXml(ln)}</text>`;
      qy += 52;
      return el;
    })
    .join("\n");

  const svg = `
  <svg width="1080" height="1080" viewBox="0 0 1080 1080" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="qg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${p.bg1}"/><stop offset="100%" stop-color="${p.bg2}"/></linearGradient></defs>
    <rect width="1080" height="1080" fill="#f8fafc"/>
    <rect x="0" y="0" width="1080" height="390" fill="url(#qg)"/>
    <rect x="110" y="74" width="460" height="48" rx="24" fill="${p.pill}" stroke="${p.accent}" stroke-opacity="0.5" stroke-width="2"/>
    <text x="138" y="105" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="${p.accent}">${escapeXml(badge.toUpperCase())}</text>
    <text x="110" y="255" font-family="Segoe UI, Arial, sans-serif" font-size="108" font-weight="900" fill="#ffffff">${escapeXml(bigStat)}</text>
    <text x="110" y="325" font-family="Segoe UI, Arial, sans-serif" font-size="30" font-weight="700" fill="${p.accent}">${escapeXml(statLabel)}</text>
    <rect x="110" y="438" width="84" height="8" rx="4" fill="${p.bg2}"/>
    ${quoteSvg}
    <rect x="110" y="900" width="860" height="2" fill="#e2e8f0"/>
    <text x="110" y="960" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="800" fill="${p.bg2}">${escapeXml(footer)}</text>
    <text x="970" y="960" text-anchor="end" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="700" fill="#64748b">ZIGO • MİKRO REHBER</text>
  </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 86 }).toBuffer();
}

async function renderSolvedExampleWebp({ badge, title, question, steps, answer, footer, palette = "indigo" }) {
  const p = PALETTES[palette] ?? PALETTES.indigo;
  const qLines = wrapText(question, 42).slice(0, 3);
  let qy = 290;
  const qSvg = qLines
    .map((ln) => {
      const el = `<text x="132" y="${qy}" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="700" fill="#0f172a">${escapeXml(ln)}</text>`;
      qy += 36;
      return el;
    })
    .join("\n");

  let sy = 480;
  const stepSvg = (steps ?? [])
    .slice(0, 3)
    .map((st, idx) => {
      const lines = wrapText(st, 42).slice(0, 2);
      const num = `<rect x="128" y="${sy - 24}" width="34" height="34" rx="10" fill="${p.bg2}"/><text x="145" y="${sy}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="800" fill="#ffffff">${idx + 1}</text>`;
      const txt = lines
        .map((ln, i) => `<text x="180" y="${sy + i * 32}" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="600" fill="#1e293b">${escapeXml(ln)}</text>`)
        .join("\n");
      sy += Math.max(1, lines.length) * 32 + 32;
      return `${num}\n${txt}`;
    })
    .join("\n");

  const svg = `
  <svg width="1080" height="1080" viewBox="0 0 1080 1080" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="sg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${p.bg1}"/><stop offset="100%" stop-color="${p.bg2}"/></linearGradient></defs>
    <rect width="1080" height="1080" fill="url(#sg)"/>
    <rect x="96" y="74" width="460" height="46" rx="23" fill="${p.pill}" stroke="${p.accent}" stroke-opacity="0.45" stroke-width="2"/>
    <text x="124" y="105" font-family="Segoe UI, Arial, sans-serif" font-size="19" font-weight="700" fill="${p.accent}">${escapeXml(badge.toUpperCase())}</text>
    <text x="96" y="182" font-family="Segoe UI, Arial, sans-serif" font-size="38" font-weight="800" fill="#ffffff">${escapeXml(title)}</text>
    <rect x="96" y="216" width="888" height="190" rx="24" fill="#fef3c7" stroke="#f59e0b" stroke-width="3"/>
    <text x="132" y="250" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="900" fill="#b45309">ÖRNEK SORU</text>
    ${qSvg}
    <rect x="96" y="424" width="888" height="430" rx="26" fill="#ffffff"/>
    ${stepSvg}
    <rect x="96" y="876" width="888" height="76" rx="20" fill="#10b981"/>
    <text x="540" y="924" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="900" fill="#ffffff">CEVAP: ${escapeXml(answer)}</text>
    <text x="96" y="1018" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="700" fill="${p.accent}">ZIGO ÇÖZÜMLÜ ÖRNEK • ${escapeXml(footer)}</text>
  </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 86 }).toBuffer();
}

async function renderDiagramWebp({ badge, title, diagramType, captionLine, subPoints, footer, palette = "indigo" }) {
  const p = PALETTES[palette] ?? PALETTES.indigo;
  const titleLines = wrapText(title, 28).slice(0, 2);
  let y = 218;
  const titleSvg = titleLines
    .map((line) => {
      const el = `<text x="96" y="${y}" font-family="Segoe UI, Arial, sans-serif" font-size="40" font-weight="800" fill="#ffffff">${escapeXml(line)}</text>`;
      y += 50;
      return el;
    })
    .join("\n");

  const boxY = y + 20;
  let diagramSvg = "";
  if (diagramType === "sine_wave") {
    diagramSvg = `
      <line x1="165" y1="455" x2="515" y2="455" stroke="#94a3b8" stroke-width="3"/>
      <path d="M 175 455 Q 230 335 285 455 T 395 455 T 505 455" fill="none" stroke="${p.bg2}" stroke-width="7" stroke-linecap="round"/>
      <line x1="230" y1="395" x2="230" y2="455" stroke="#e11d48" stroke-width="3" stroke-dasharray="4,4"/>
      <text x="242" y="425" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="800" fill="#e11d48">A (Genlik)</text>
      <line x1="230" y1="375" x2="450" y2="375" stroke="#059669" stroke-width="4"/>
      <text x="340" y="362" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="800" fill="#059669">λ (Dalga Boyu)</text>`;
  } else if (diagramType === "coordinate_line") {
    diagramSvg = `
      <line x1="175" y1="470" x2="505" y2="470" stroke="#64748b" stroke-width="3"/>
      <line x1="340" y1="320" x2="340" y2="590" stroke="#64748b" stroke-width="3"/>
      <line x1="210" y1="555" x2="470" y2="345" stroke="${p.bg2}" stroke-width="7" stroke-linecap="round"/>
      <text x="395" y="368" font-family="Consolas, monospace" font-size="24" font-weight="900" fill="#e11d48">y = m·x + n</text>
      <text x="355" y="495" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="#334155">m = Eğim (tan α)</text>`;
  } else if (diagramType === "neuron") {
    diagramSvg = `
      <circle cx="240" cy="455" r="46" fill="${p.bg2}" fill-opacity="0.2" stroke="${p.bg2}" stroke-width="5"/>
      <circle cx="240" cy="455" r="16" fill="${p.bg2}"/>
      <line x1="286" y1="455" x2="455" y2="455" stroke="#e11d48" stroke-width="7"/>
      <rect x="315" y="438" width="42" height="34" rx="10" fill="#f59e0b"/>
      <rect x="375" y="438" width="42" height="34" rx="10" fill="#f59e0b"/>
      <text x="240" y="530" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="800" fill="${p.bg1}">Dendrit &amp; Gövde</text>
      <text x="370" y="418" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="800" fill="#b45309">Miyelin Kılıf (Akson)</text>`;
  } else if (diagramType === "pyramid") {
    diagramSvg = `
      <polygon points="340,320 190,565 490,565" fill="#10b981" fill-opacity="0.2" stroke="#059669" stroke-width="5"/>
      <line x1="290" y1="402" x2="390" y2="402" stroke="#059669" stroke-width="3"/>
      <line x1="240" y1="484" x2="440" y2="484" stroke="#059669" stroke-width="3"/>
      <text x="340" y="382" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="800" fill="#064e3b">3. Tüketici (%0.1)</text>
      <text x="340" y="454" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="19" font-weight="800" fill="#064e3b">1-2. Tüketici (%1-%10)</text>
      <text x="340" y="536" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="900" fill="#064e3b">Üreticiler (%100)</text>`;
  } else if (diagramType === "scale_balance") {
    diagramSvg = `
      <line x1="340" y1="340" x2="340" y2="555" stroke="#334155" stroke-width="8"/>
      <rect x="260" y="555" width="160" height="22" rx="8" fill="#334155"/>
      <line x1="210" y1="390" x2="470" y2="390" stroke="${p.bg2}" stroke-width="8" stroke-linecap="round"/>
      <rect x="175" y="425" width="90" height="58" rx="12" fill="#e0e7ff" stroke="${p.bg2}" stroke-width="4"/>
      <rect x="415" y="425" width="90" height="58" rx="12" fill="#dcfce7" stroke="#059669" stroke-width="4"/>
      <text x="220" y="462" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="900" fill="${p.bg1}">Sol</text>
      <text x="460" y="462" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="900" fill="#064e3b">Sağ</text>
      <text x="340" y="325" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="800" fill="#e11d48">Eşitlik Dengesi (=)</text>`;
  } else if (diagramType === "magnet") {
    diagramSvg = `
      <rect x="190" y="420" width="150" height="72" rx="10" fill="#ef4444"/>
      <rect x="340" y="420" width="150" height="72" rx="10" fill="#2563eb"/>
      <text x="265" y="468" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="34" font-weight="900" fill="#ffffff">N</text>
      <text x="415" y="468" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="34" font-weight="900" fill="#ffffff">S</text>
      <path d="M 245 415 C 245 335, 435 335, 435 415" fill="none" stroke="#64748b" stroke-width="4" stroke-dasharray="6,5"/>
      <path d="M 245 497 C 245 575, 435 575, 435 497" fill="none" stroke="#64748b" stroke-width="4" stroke-dasharray="6,5"/>
      <text x="340" y="330" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="800" fill="#334155">Manyetik Alan: N → S</text>`;
  } else if (diagramType === "percent_bar") {
    diagramSvg = `
      <rect x="180" y="410" width="320" height="60" rx="16" fill="#e2e8f0"/>
      <rect x="180" y="410" width="224" height="60" rx="16" fill="${p.bg2}"/>
      <text x="292" y="450" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="900" fill="#ffffff">%70</text>
      <text x="452" y="450" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="800" fill="#475569">%30</text>
      <text x="340" y="515" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="800" fill="${p.bg1}">100x Modeliyle Yüzde Hesabı</text>`;
  } else {
    diagramSvg = `
      <circle cx="340" cy="455" r="105" fill="none" stroke="#e2e8f0" stroke-width="18"/>
      <circle cx="340" cy="455" r="105" fill="none" stroke="${p.bg2}" stroke-width="18" stroke-dasharray="495 165" stroke-linecap="round"/>
      <text x="340" y="468" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="40" font-weight="900" fill="${p.bg1}">%100</text>
      <text x="340" y="505" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="#64748b">KAZANIM ODAKLI</text>`;
  }

  let py = boxY + 90;
  const pointsSvg = (subPoints ?? [])
    .slice(0, 3)
    .map((pt) => {
      const lines = wrapText(pt, 22).slice(0, 2);
      const dotY = py - 8;
      const el = lines
        .map((ln, i) => `<text x="590" y="${py + i * 32}" font-family="Segoe UI, Arial, sans-serif" font-size="23" font-weight="700" fill="#0f172a">${escapeXml(ln)}</text>`)
        .join("\n");
      py += Math.max(1, lines.length) * 32 + 34;
      return `<circle cx="570" cy="${dotY}" r="6" fill="${p.bg2}"/>\n${el}`;
    })
    .join("\n");

  const svg = `
  <svg width="1080" height="1080" viewBox="0 0 1080 1080" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="dg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${p.bg1}"/><stop offset="100%" stop-color="${p.bg2}"/></linearGradient></defs>
    <rect width="1080" height="1080" fill="url(#dg)"/>
    <rect x="96" y="96" width="460" height="50" rx="25" fill="${p.pill}" stroke="${p.accent}" stroke-opacity="0.45" stroke-width="2"/>
    <text x="124" y="129" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="${p.accent}">${escapeXml(badge.toUpperCase())}</text>
    ${titleSvg}
    <rect x="96" y="${boxY}" width="888" height="${950 - boxY - 64}" rx="32" fill="#ffffff"/>
    ${diagramSvg}
    <line x1="548" y1="${boxY + 50}" x2="548" y2="${950 - 110}" stroke="#e2e8f0" stroke-width="3"/>
    ${pointsSvg}
    <rect x="126" y="${950 - 148}" width="828" height="56" rx="16" fill="#f1f5f9"/>
    <text x="540" y="${950 - 112}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="700" fill="${p.bg1}">${escapeXml(captionLine)}</text>
    <text x="96" y="1018" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="700" fill="${p.accent}">ZIGO GÖRSEL DİYAGRAM • ${escapeXml(footer)}</text>
  </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 86 }).toBuffer();
}

// ── 100 High-Quality Teacher Posts (5 per teacher x 20 teachers) ──────────────
const TEACHER_POSTS = [
  // 1. teacher_mat_lgs (Elif Karahan - LGS Matematik)
  {
    authorKey: "teacher_mat_lgs",
    areaName: "LGS Matematik",
    targetGrade: "8. Sınıf",
    title: "Doğrusal Denklemler: Eğim ve Grafik Çizimi",
    caption: "y = mx + n doğrusunda x'in katsayısı olan m daima eğimi verir! Sağa yatık doğruların eğimi pozitif, sola yatık doğruların eğimi negatiftir.",
    visual: { type: "diagram", diagramType: "coordinate_line", badge: "LGS Matematik • Eğim", title: "Doğrusal Denklemler ve Eğim (m)", subPoints: ["m = Dikey / Yatay uzunluk", "Sağa yatık (+), sola yatık (-)", "n değeri y eksenini kestiği yer"], captionLine: "y yalnız bırakıldığında x'in katsayısı doğrudan eğimi verir!", palette: "indigo" },
  },
  {
    authorKey: "teacher_mat_lgs",
    areaName: "LGS Matematik",
    targetGrade: "8. Sınıf",
    title: "Çözümlü LGS Örneği: Kareköklü Sayılarda Yaklaşık Değer",
    caption: "√75 sayısı hangi iki ardışık tam sayı arasındadır ve hangisine daha yakındır? Tam kare sayılarla hemen kıyaslayalım!",
    visual: { type: "solved_example", badge: "LGS Matematik • Çözümlü Soru", title: "Kareköklü Sayılarda Sıralama", question: "√75 sayısı hangi iki tam sayı arasındadır ve hangisine daha yakındır?", steps: ["75'ten küçük ve büyük tam kareleri bul: 64 < 75 < 81", "Kareköklerini al: 8 < √75 < 9", "Uzaklığı ölç: |75 - 64| = 11, |81 - 75| = 6 → 81'e daha yakın!"], answer: "8 ile 9 arasında, 9'a daha yakın", palette: "violet" },
  },
  {
    authorKey: "teacher_mat_lgs",
    areaName: "LGS Matematik",
    targetGrade: "8. Sınıf",
    title: "Cebirsel Özdeşlikler: Sınavda En Çok Kullanılan 3 Formül",
    caption: "İki kare farkı a² - b² = (a - b)(a + b) özdeşliği büyük sayılarda çarpma işlemini saniyeler içinde çözdürür!",
    visual: { type: "formula", badge: "8. Sınıf • Özdeşlikler", title: "3 Temel Cebirsel Özdeşlik", formulas: [{ label: "Toplamın Karesi", expr: "(a + b)² = a² + 2ab + b²" }, { label: "Farkın Karesi", expr: "(a - b)² = a² - 2ab + b²" }, { label: "İki Kare Farkı", expr: "a² - b² = (a - b)(a + b)" }, { label: "Sayısal Örnek", expr: "102² - 98² = (102-98)(102+98) = 800" }], note: "2ab terimini asla unutma: (a+b)² ≠ a² + b²!", palette: "indigo" },
  },
  {
    authorKey: "teacher_mat_lgs",
    areaName: "LGS Matematik",
    targetGrade: "8. Sınıf",
    title: "Eşitsizliklerde Yön Değiştirme Kuralı",
    caption: "Bir eşitsizliğin her iki tarafı NEGATİF bir sayıyla çarpılır veya bölünürse eşitsizlik işareti yön değiştirir (< iken > olur).",
    visual: { type: "quote_tip", badge: "LGS Matematik • Kritik Uyarı", bigStat: "(-1)×", statLabel: "Negatifle çarpınca yön değişir", quote: "Eşitsizlik çözerken her iki tarafı negatif bir sayıya böldüğünde < ile > işaretini ters çevirmeyi asla unutma!", footer: "Elif Karahan • LGS Matematik", palette: "rose" },
  },
  {
    authorKey: "teacher_mat_lgs",
    areaName: "7. Sınıf Matematik",
    targetGrade: "7. Sınıf",
    title: "Yüzde Problemlerinde 100x Modeli",
    caption: "Bilinmeyen bütüne x yerine 100x demek kesirli işlemlerle uğraşmadan tüm artış ve indirimleri zihinden yapmanızı sağlar.",
    visual: { type: "diagram", diagramType: "percent_bar", badge: "7-8. Sınıf • Yüzdeler", title: "100x Modeliyle Hızlı Yüzde Hesabı", subPoints: ["Bütüne daima 100x de", "%20 zam → 120x olur", "%30 indirim → 70x olur"], captionLine: "Art arda iki indirim doğrudan toplanmaz, kalan üzerinden hesaplanır!", palette: "teal" },
  },

  // 2. teacher_mat_yks (Kerem Demirci - TYT-AYT Matematik)
  {
    authorKey: "teacher_mat_yks",
    areaName: "AYT Matematik",
    targetGrade: "12. Sınıf",
    title: "Polinomlarda Kalan Bulma Teoremi",
    caption: "P(x) polinomunun (x - a) ile bölümünden kalan doğrudan P(a)'dır. Böleni sıfıra eşitle, x'i bul ve P(x)'te yerine yaz!",
    visual: { type: "solved_example", badge: "AYT Matematik • Polinomlar", title: "Kalan Bulmada 3 Saniyelik Yöntem", question: "P(x) = x³ - 2x² + 5x - 4 polinomunun (x - 2) ile bölümünden kalan kaçtır?", steps: ["Böleni sıfıra eşitle: x - 2 = 0 → x = 2", "P(2) değerini hesapla: 2³ - 2(2²) + 5(2) - 4", "İşlemi tamamla: 8 - 8 + 10 - 4 = 6"], answer: "Kalan = 6", palette: "indigo" },
  },
  {
    authorKey: "teacher_mat_yks",
    areaName: "AYT Matematik",
    targetGrade: "12. Sınıf",
    title: "İkinci Dereceden Denklemler: Diskriminant (Δ) Analizi",
    caption: "Δ = b² - 4ac değerinin işareti köklerin varlığını ve sayısını belirler. Kökler toplamı -b/a, çarpımı ise c/a'dır.",
    visual: { type: "formula", badge: "AYT Matematik • Denklemler", title: "Diskriminant (Δ) ve Kök İlişkileri", formulas: [{ label: "Diskriminant", expr: "Δ = b² - 4ac" }, { label: "Δ > 0 vs Δ = 0 vs Δ < 0", expr: "2 Reel Kök | Çakışık Kök | Reel Kök Yok" }, { label: "Kökler Toplamı", expr: "x₁ + x₂ = -b / a" }, { label: "Kökler Çarpımı", expr: "x₁ · x₂ = c / a" }], note: "Kökleri bulmadan toplam ve çarpım sorularını bu iki formülle çöz!", palette: "violet" },
  },
  {
    authorKey: "teacher_mat_yks",
    areaName: "AYT Matematik",
    targetGrade: "12. Sınıf",
    title: "Aritmetik Dizi vs Geometrik Dizi Karşılaştırması",
    caption: "Ardışık terimler arasındaki FARK sabit ise aritmetik dizi, ORAN sabit ise geometrik dizidir.",
    visual: { type: "comparison", badge: "AYT Matematik • Diziler", title: "Aritmetik vs Geometrik Dizi", leftTitle: "ARİTMETİK DİZİ", leftItems: ["Ortak fark (d) sabittir", "aₙ = a₁ + (n-1)·d", "Ortanca = (a₁ + a₃) / 2", "Sₙ = (n/2)·(a₁ + aₙ)"], rightTitle: "GEOMETRİK DİZİ", rightItems: ["Ortak çarpan (r) sabittir", "aₙ = a₁ · rⁿ⁻¹", "Ortanca² = a₁ · a₃", "Sₙ = a₁·(1-rⁿ)/(1-r)"], palette: "sky" },
  },
  {
    authorKey: "teacher_mat_yks",
    areaName: "AYT Matematik",
    targetGrade: "12. Sınıf",
    title: "Belirli İntegral ve Eğri Altında Kalan Alan",
    caption: "x ekseninin üstündeki alan pozitif, altındaki alan negatiftir. İki eğri arasındaki alan ∫(üst - alt)dx ile bulunur!",
    visual: { type: "card", badge: "AYT Matematik • İntegral", title: "İntegral ile Alan Hesabında 4 Kural", bullets: ["∫ f'(x)dx = f(x) + C (belirsiz integral)", "Alan daima pozitiftir, x ekseni altında eksi al", "İki eğri arası alan: ∫[f(x) - g(x)]dx", "Tek fonksiyonların [-a, a] aralığı integrali 0'dır"], palette: "emerald" },
  },
  {
    authorKey: "teacher_mat_yks",
    areaName: "TYT Matematik",
    targetGrade: "11. Sınıf",
    title: "Mutlak Değer Denklemlerinde Terazi Dengesi",
    caption: "|x - a| = b ifadesi sayı doğrusunda x'in a noktasına uzaklığının b birim olması demektir.",
    visual: { type: "diagram", diagramType: "scale_balance", badge: "TYT Matematik • Mutlak Değer", title: "Denklem & Mutlak Değer Dengesi", subPoints: ["|x - a| = b → x-a = b veya -b", "|u| ≥ 0 her zaman negatif olamaz", "Uzaklık kavramıyla hızlı çöz"], captionLine: "Mutlak değer hiçbir zaman negatif bir sayıya eşit olamaz!", palette: "indigo" },
  },

  // 3. teacher_geometri (Tolga Avcı - Geometri)
  {
    authorKey: "teacher_geometri",
    areaName: "AYT Matematik",
    targetGrade: "11. Sınıf",
    title: "30°-60°-90° Özel Dik Üçgeni",
    caption: "30°'nin karşısı a ise 90°'nin karşısı 2a, 60°'nin karşısı a√3'tür. Geometri sorularının yarısında bu üçgeni arayın!",
    visual: { type: "formula", badge: "Geometri • Özel Üçgenler", title: "30°-60°-90° ve 45°-45°-90° Oranları", formulas: [{ label: "30° Karşısı (Temel)", expr: "a" }, { label: "60° Karşısı", expr: "a · √3" }, { label: "90° Karşısı (Hipotenüs)", expr: "2a" }, { label: "45°-45°-90° Kenarları", expr: "a - a - a√2" }], note: "120° veya 135° gördüğünde dış açıyı uzatıp özel üçgen oluştur!", palette: "indigo" },
  },
  {
    authorKey: "teacher_geometri",
    areaName: "LGS Matematik",
    targetGrade: "8. Sınıf",
    title: "Üçgende Benzerlik Oranı ve Alan İlişkisi",
    caption: "İki üçgenin benzerlik oranı k ise çevreleri oranı da k, ancak ALANLARI oranı k² olur! En sık düşülen tuzak budur.",
    visual: { type: "quote_tip", badge: "Geometri • Benzerlik Tuzağı", bigStat: "k²", statLabel: "Benzer üçgenlerde alan oranı", quote: "Benzerlik oranı k ise yükseklikler ve çevreler oranı k, fakat alanlar oranı k'nın karesidir (k²)!", footer: "Tolga Avcı • Geometri", palette: "rose" },
  },
  {
    authorKey: "teacher_geometri",
    areaName: "TYT Matematik",
    targetGrade: "10. Sınıf",
    title: "Çokgenlerde İç Açı ve Dış Açı Toplamı",
    caption: "Kenar sayısı ne olursa olsun tüm dışbükey çokgenlerin dış açıları toplamı daima 360°'dir!",
    visual: { type: "card", badge: "Geometri • Çokgenler", title: "Çokgenlerde 4 Altın Formül", bullets: ["Dış açılar toplamı = 360° (her zaman sabit!)", "İç açılar toplamı = (n - 2) × 180°", "Düzgün n-gende bir dış açı = 360° / n", "İç açı + Dış açı = 180° (bütünler)"], palette: "teal" },
  },
  {
    authorKey: "teacher_geometri",
    areaName: "AYT Matematik",
    targetGrade: "11. Sınıf",
    title: "Analitik Geometride İki Nokta Arası Uzaklık",
    caption: "A(x₁, y₁) ve B(x₂, y₂) noktaları arasındaki uzaklık aslında koordinat eksenlerinde kurulan bir Pisagor üçgenidir.",
    visual: { type: "solved_example", badge: "Analitik Geometri • Örnek", title: "İki Nokta Arası Uzaklık Hesabı", question: "A(1, 2) ve B(4, 6) noktaları arasındaki uzaklık kaç birimdir?", steps: ["x farkını bul: Δx = 4 - 1 = 3", "y farkını bul: Δy = 6 - 2 = 4", "3-4-5 üçgeni (veya √(3² + 4²)) ile hipotenüsü al: 5"], answer: "|AB| = 5 birim", palette: "sky" },
  },
  {
    authorKey: "teacher_geometri",
    areaName: "AYT Matematik",
    targetGrade: "11. Sınıf",
    title: "Çemberde Teğet ve Kiriş Özellikleri",
    caption: "Merkezden teğet değme noktasına inilen yarıçap teğete DAİMA diktir (90°). Merkezden kirişe inilen dikme ise kirişi iki eşit parçaya böler.",
    visual: { type: "card", badge: "Geometri • Çember", title: "Çemberde 4 Temel Çizim Hamlesi", bullets: ["Merkezden teğete yarıçap çek → 90° dik açı oluşur", "Merkezden kirişe dik indir → kirişi ortalar", "Dış noktadan çizilen iki teğet parçası eşittir", "Paralel iki kiriş arasındaki yaylar eşittir"], palette: "amber" },
  },

  // 4. teacher_turkce (Zeynep Aksoy - Türkçe)
  {
    authorKey: "teacher_turkce",
    areaName: "LGS Türkçe",
    targetGrade: "8. Sınıf",
    title: "Anlatım Bozuklukları: Gereksiz Sözcük ve Çelişen İfadeler",
    caption: "'Kesinlikle gelebilir' ifadesinde kesinlik ve olasılık çelişir! 'Geri iade etmek' veya 'mevcut bulunan' ise gereksiz sözcük kullanımıdır.",
    visual: { type: "card", badge: "Türkçe • Anlatım Bozukluğu", title: "En Sık Çıkan 4 Anlatım Bozukluğu", bullets: ["Gereksiz sözcük: 'Ücretsiz bedava', 'ilk kez tanıştık'", "Çelişen sözler: 'Şüphesiz ... olmalı'", "Yanlış anlam: 'Ücretler pahalı' (fiyat yüksek, ürün pahalı)", "Mantık hatası: 'Bırak koşmayı, yürüyemez' (sıra ters)"], palette: "rose" },
  },
  {
    authorKey: "teacher_turkce",
    areaName: "TYT Türkçe",
    targetGrade: "10. Sınıf",
    title: "Cümle Türleri: Basit, Birleşik, Sıralı, Bağlı Cümle",
    caption: "Tek yüklemi olan ve içinde fiilimsi bulunmayan cümle Basit; içinde fiilimsi bulunan cümle ise Girişik Birleşik cümledir.",
    visual: { type: "comparison", badge: "Türkçe • Cümle Türleri", title: "Basit vs Birleşik Cümle", leftTitle: "BASİT CÜMLE", leftItems: ["Tek yüklem vardır", "İçinde fiilimsi YOKTUR", "Tek yargı bildirir", "Örn: 'Sabah erkenden uyandım.'"], rightTitle: "BİRLEŞİK CÜMLE", rightItems: ["Tek yüklem + yan cümle", "İçinde fiilimsi VARDIR", "Birden fazla yargı taşır", "Örn: 'Koşarak eve geldim.'"], palette: "amber" },
  },
  {
    authorKey: "teacher_turkce",
    areaName: "LGS Türkçe",
    targetGrade: "8. Sınıf",
    title: "Bağlaç olan 'ki' vs Ek olan '-ki'",
    caption: "Sözcüğün sonuna '-ler' eki getir: Anlamlı oluyorsa BİTİŞİK (evdeki→evdekiler), anlamsız oluyorsa AYRI (duydum ki→duydumkiler ❌) yazılır!",
    visual: { type: "solved_example", badge: "Türkçe • Yazım Kuralları", title: "'ki'nin Yazımında -ler Pratiği", question: "Aşağıdakilerden hangisinde 'ki' yanlış yazılmıştır: 'Seninki', 'Duydumki', 'Masadaki'?", steps: ["'Seninki' + ler = Seninkiler (Anlamlı → Bitişik ✓)", "'Masadaki' + ler = Masadakiler (Anlamlı → Bitişik ✓)", "'Duydumki' + ler = Duydumkiler (Anlamsız → Ayrı olmalı! ✗)"], answer: "'Duydum ki' ayrı yazılmalıdır", palette: "indigo" },
  },
  {
    authorKey: "teacher_turkce",
    areaName: "TYT Türkçe",
    targetGrade: "12. Sınıf",
    title: "Paragrafta Ana Düşünce ve Başlık Bulma",
    caption: "Yazarın 'asıl vurgulamak istediği' yargı genellikle parçanın ilk veya son 2 cümlesinde, özellikle 'kısacası, özetle, demek ki' ifadelerinden sonra yer alır.",
    visual: { type: "timeline", badge: "TYT Türkçe • Paragraf", title: "Ana Düşünceyi Bulmada 4 Adım", steps: [{ stepTitle: "1. Konuyu Belirle", desc: "'Bu parçada ne anlatılıyor?' sorusuna 2 kelimelik yanıt ver" }, { stepTitle: "2. Yazarın Bakışını Yakala", desc: "Yazar konuyu savunuyor mu, eleştiriyor mu?" }, { stepTitle: "3. Sonuç Bağlaçlarına Bak", desc: "'Ancak, oysa, kısacası, bu yüzden' sonrasını dikkatle oku" }, { stepTitle: "4. Kapsayıcı Şıkkı Seç", desc: "Parçanın sadece bir bölümünü değil tamamını kapsayan şıkkı bul" }], palette: "teal" },
  },
  {
    authorKey: "teacher_turkce",
    areaName: "LGS Türkçe",
    targetGrade: "7. Sınıf",
    title: "Fiilde Çatı: Etken-Edilgen ve Geçişli-Geçişsiz",
    caption: "Fiilin başına 'onu' sözcüğünü getir: Anlamlıysa Geçişli (onu okudu ✓), anlamsızsa Geçişsizdir (onu uyudu ❌).",
    visual: { type: "card", badge: "Türkçe • Fiilde Çatı", title: "Fiilde Çatıyı 2 Soruda Çöz", bullets: ["Özne işi yapıyorsa ETKEN, başkası yapıyorsa EDİLGEN (-l/-n)", "İsim cümlelerinde kesinlikle çatı özelliği aranmaz!", "Fiil + 'onu' anlamlıysa GEÇİŞLİ, anlamsızsa GEÇİŞSİZ", "İşteş (-ş): Karşılıklı veya birlikte yapılma anlamı"], palette: "violet" },
  },

  // 5. teacher_edebiyat (Ayşe Kılıç - AYT Edebiyat)
  {
    authorKey: "teacher_edebiyat",
    areaName: "AYT Edebiyat",
    targetGrade: "10. Sınıf",
    title: "Halk Edebiyatı vs Divan Edebiyatı",
    caption: "Halk edebiyatı hece ölçüsü ve dörtlük nazım birimiyle sade Türkçe kullanırken; Divan edebiyatı aruz ölçüsü ve beyitle ağır bir dil kullanır.",
    visual: { type: "comparison", badge: "AYT Edebiyat • Dönemler", title: "Halk vs Divan Edebiyatı", leftTitle: "HALK EDEBİYATI", leftItems: ["Hece ölçüsü (7, 8, 11'li)", "Nazım birimi dörtlüktür", "Sade, anlaşılır halk dili", "Yarım ve cinaslı kafiye"], rightTitle: "DİVAN EDEBİYATI", rightItems: ["Aruz ölçüsü kullanılır", "Nazım birimi beyittir", "Arapça-Farsça tamlamalar", "Tam ve zengin kafiye"], palette: "amber" },
  },
  {
    authorKey: "teacher_edebiyat",
    areaName: "AYT Edebiyat",
    targetGrade: "10. Sınıf",
    title: "Divan Edebiyatı Nazım Biçimleri: Gazel ve Kaside",
    caption: "Gazel aa-ba-ca kafiye düzeniyle 5-15 beyitten oluşur ve aşk/güzellik işler; Kaside ise 33-99 beyit olup övgü amaçlı yazılır.",
    visual: { type: "card", badge: "AYT Edebiyat • Divan Şiiri", title: "Divan Nazım Biçimlerinin Şifreleri", bullets: ["Gazel: 5-15 beyit, aa-ba-ca, ilk beyit matla, son beyit makta", "Kaside: 33-99 beyit, din ve devlet büyüklerine övgü", "Mesnevi: aa-bb-cc, her beyit kendi içinde kafiyeli (uzun hikaye)", "Rubai & Tuyuğ: 4 dize, tek dörtlükte yoğun felsefi düşünce"], palette: "rose" },
  },
  {
    authorKey: "teacher_edebiyat",
    areaName: "AYT Edebiyat",
    targetGrade: "11. Sınıf",
    title: "Tanzimat Romanının İlkleri",
    caption: "İlk yerli roman Şemsettin Sami (Taaşşuk-ı Talat ve Fitnat), ilk edebi roman Namık Kemal (İntibah), ilk realist roman Recaizade Mahmut Ekrem (Araba Sevdası)!",
    visual: { type: "timeline", badge: "AYT Edebiyat • İlkler", title: "Türk Romanında İlklerin Kronolojisi", steps: [{ stepTitle: "İlk Çeviri Roman: Telemak (1859)", desc: "Yusuf Kamil Paşa tarafından Fenelon'dan çevrildi" }, { stepTitle: "İlk Yerli Roman: Taaşşuk-ı Talat ve Fitnat", desc: "Şemsettin Sami (1872) — görücü usulü evlilik" }, { stepTitle: "İlk Edebi Roman: İntibah", desc: "Namık Kemal — romantizm akımı etkisi" }, { stepTitle: "İlk Realist Roman: Araba Sevdası", desc: "Recaizade Mahmut Ekrem — yanlış Batılılaşma" }], palette: "indigo" },
  },
  {
    authorKey: "teacher_edebiyat",
    areaName: "AYT Edebiyat",
    targetGrade: "12. Sınıf",
    title: "Cumhuriyet Dönemi Şiir Toplulukları",
    caption: "Yedi Meşaleciler, Garipçiler (Orhan Veli, Melih Cevdet, Oktay Rifat) ve İkinci Yeni akımlarının temel özelliklerini karşılaştırın.",
    visual: { type: "card", badge: "AYT Edebiyat • Cumhuriyet", title: "Cumhuriyet Şiirinde 4 Önemli Hareket", bullets: ["Beş Hececiler: Aruzdan heceye geçiş, memleket sevgisi", "Yedi Meşaleciler: 'Canlılık, samimiyet, daima yenilik'", "Garip (I. Yeni): Ölçü-kafiyeyi reddetti, günlük konuşma dili", "İkinci Yeni: İmgeci, soyut, kapalı anlatım (Cemal Süreya)"], palette: "violet" },
  },
  {
    authorKey: "teacher_edebiyat",
    areaName: "AYT Edebiyat",
    targetGrade: "11. Sınıf",
    title: "Edebi Akımlar: Klasisizm, Romantizm, Realizm",
    caption: "Klasisizmde akıl ve sağduyu, Romantizmde duygu ve hayal, Realizmde ise gözlem ve gerçekçilik ön plandadır.",
    visual: { type: "comparison", badge: "AYT Edebiyat • Akımlar", title: "Romantizm vs Realizm", leftTitle: "ROMANTİZM", leftItems: ["Duygu ve hayal ön planda", "Yazar kişiliğini gizlemez", "İyi-kötü çatışması keskin", "Namık Kemal, Victor Hugo"], rightTitle: "REALİZM", rightItems: ["Gerçekçi gözlem esastır", "Yazar olayda tarafsız kalır", "Olağanüstü tesadüfler yok", "Halit Ziya, Flaubert"], palette: "teal" },
  },

  // 6. teacher_fen (Murat Yıldırım - LGS Fen Bilimleri)
  {
    authorKey: "teacher_fen",
    areaName: "LGS Fen Bilimleri",
    targetGrade: "8. Sınıf",
    title: "Sıvı Basıncı: Derinlik ve Yoğunluk İlişkisi",
    caption: "Sıvı basıncı kabın şekline veya sıvı miktarına bağlı DEĞİLDİR; yalnızca sıvının derinliğine (h) ve yoğunluğuna (d) bağlıdır (P = h·d·g)!",
    visual: { type: "formula", badge: "8. Sınıf Fen • Sıvı Basıncı", title: "Sıvı ve Gaz Basıncı Temel Kuralları", formulas: [{ label: "Sıvı Basıncı", expr: "P = h · d · g  (Derinlik × Yoğunluk)" }, { label: "Pascal Prensibi", expr: "Sıvılar basıncı her yöne aynen iletir" }, { label: "Açık Hava Basıncı (Torricelli)", expr: "P₀ = 76 cm Hg (Deniz seviyesinde)" }, { label: "Yükseğe Çıkıldıkça", expr: "Açık hava basıncı AZALIR" }], note: "Kabın tabanı geniş veya dar olsa da aynı h ve d'de basınç EŞİTTİR!", palette: "sky" },
  },
  {
    authorKey: "teacher_fen",
    areaName: "LGS Fen Bilimleri",
    targetGrade: "8. Sınıf",
    title: "Madde ve Isı: Öz Isı (c) ile Sıcaklık Artışı",
    caption: "Öz ısısı küçük olan maddeler (örneğin metaller) çabuk ısınır ve çabuk soğur; öz ısısı büyük olan su ise geç ısınır, geç soğur!",
    visual: { type: "comparison", badge: "8. Sınıf Fen • Isı & Sıcaklık", title: "Öz Isısı Küçük vs Büyük Madde", leftTitle: "KÜÇÜK ÖZ ISI (Örn: Demir)", leftItems: ["Çabuk ısınır, çabuk soğur", "1 °C artırmak için az ısı gerekir", "Termometre ve tavalarda seçilir", "Sıcaklık değişimi (ΔT) büyüktür"], rightTitle: "BÜYÜK ÖZ ISI (Örn: Su)", rightItems: ["Geç ısınır, geç soğur", "1 °C artırmak için çok ısı gerekir", "Kalorifer peteklerinde kullanılır", "İklimleri ılımanlaştırır"], palette: "amber" },
  },
  {
    authorKey: "teacher_fen",
    areaName: "LGS Fen Bilimleri",
    targetGrade: "8. Sınıf",
    title: "Periyodik Tabloda Metal, Ametal ve Yarı Metal",
    caption: "Periyodik sistemde yatay sıralara Periyot (7 tane), dikey sütunlara Grup (18 tane) denir. Benzer kimyasal özellik gösterenler aynı gruptadır.",
    visual: { type: "card", badge: "8. Sınıf Fen • Periyodik Sistem", title: "Periyodik Tablo Özeti", bullets: ["7 Periyot (yatay), 18 Grup (dikey) bulunur", "Metaller sol tarafta: Tel-levha olur, ısı/elektrik iletir", "Ametaller sağ tarafta: Kırılgan, mat, elektron almaya yatkın", "8A Soygazlar: Kararlı yapı, oda sıcaklığında gaz"], palette: "emerald" },
  },
  {
    authorKey: "teacher_fen",
    areaName: "LGS Fen Bilimleri",
    targetGrade: "8. Sınıf",
    title: "Elektrik Yükleri: İtme, Çekme ve Topraklama",
    caption: "Aynı cins yükler (+ + veya - -) birbirini iter; zıt yükler (+ -) birbirini çeker. Topraklama yüklü cisimleri nötr hale getirir.",
    visual: { type: "diagram", diagramType: "magnet", badge: "8. Sınıf Fen • Elektriklenme", title: "Yük Etkileşimi & Kutupsal Çekim", subPoints: ["Aynı yükler/kutuplar birbirini İTER", "Zıt yükler/kutuplar birbirini ÇEKER", "Topraklama fazla yükü nötrler"], captionLine: "Sürtünme ile elektriklenmede zıt yükle, dokunmada aynı yükle yüklenir!", palette: "rose" },
  },
  {
    authorKey: "teacher_fen",
    areaName: "LGS Fen Bilimleri",
    targetGrade: "8. Sınıf",
    title: "Fiziksel Değişim vs Kimyasal Değişim",
    caption: "Hal değişimi ve kırılma fizikseldir; yanma, paslanma, mayalanma ve pişme ise maddenin iç yapısını değiştiren kimyasal değişimlerdir.",
    visual: { type: "comparison", badge: "8. Sınıf Fen • Madde", title: "Fiziksel vs Kimyasal Değişim", leftTitle: "FİZİKSEL DEĞİŞİM", leftItems: ["Sadece dış görünüm değişir", "Yeni madde OLUŞMAZ", "Erime, donma, buharlaşma", "Kağıdın yırtılması, çözünme"], rightTitle: "KİMYASAL DEĞİŞİM", rightItems: ["İç yapı (atom bağı) değişir", "Yeni madde OLUŞUR", "Yanma, küflenme, paslanma", "Ekmeğin pişmesi, sindirim"], palette: "teal" },
  },

  // 7. teacher_fizik (Caner Özkan - YKS Fizik)
  {
    authorKey: "teacher_fizik",
    areaName: "YKS Fizik",
    targetGrade: "11. Sınıf",
    title: "Newton'un 3 Hareket Yasası Tek Kartta",
    caption: "Net kuvvet sıfırsa cisim durmaya veya sabit hızlı hareketine devam eder (Eylemsizlik). Net kuvvet varsa F_net = m · a ivmesi oluşur!",
    visual: { type: "formula", badge: "TYT-AYT Fizik • Dinamik", title: "Newton'un Hareket Yasaları", formulas: [{ label: "1. Yasa (Eylemsizlik)", expr: "F_net = 0  ⇒  v = sabit (veya 0)" }, { label: "2. Yasa (Temel Yasa)", expr: "F_net = m · a" }, { label: "3. Yasa (Etki - Tepki)", expr: "F_etki = -F_tepki (farklı cisimlere!)" }, { label: "Sürtünme Kuvveti", expr: "f_s = k · N" }], note: "Etki ve tepki kuvvetleri farklı cisimlere etki ettiği için birbirini götürmez!", palette: "sky" },
  },
  {
    authorKey: "teacher_fizik",
    areaName: "AYT Fizik",
    targetGrade: "11. Sınıf",
    title: "Serbest Düşme ve Atışlar: 5 - 15 - 25 Kuralı",
    caption: "İlk hızsız serbest bırakılan bir cisim g = 10 m/s² ivmeyle her saniye hızını 10 artırır ve sırasıyla 5m, 15m, 25m, 35m yol alır!",
    visual: { type: "solved_example", badge: "AYT Fizik • Atışlar", title: "Serbest Düşmede 5-15-25 Kuralı", question: "80 metre yükseklikten serbest bırakılan bir taş kaç saniyede yere çarpar? (g = 10 m/s²)", steps: ["İlk 3 saniyeyi topla: 5 + 15 + 25 = 45 m", "4. saniyede 35 m daha düşer: 45 + 35 = 80 m!", "Formülle kontrol: h = ½gt² → 80 = 5t² → t = 4 sn"], answer: "t = 4 saniye (V_son = 40 m/s)", palette: "indigo" },
  },
  {
    authorKey: "teacher_fizik",
    areaName: "YKS Fizik",
    targetGrade: "10. Sınıf",
    title: "Dalgalar: Hız, Frekans ve Dalga Boyu (v = λ · f)",
    caption: "Dalganın hızı yalnızca ORTAMA, frekansı ve periyodu ise yalnızca KAYNAĞA bağlıdır! Ortam değişse bile frekans değişmez.",
    visual: { type: "diagram", diagramType: "sine_wave", badge: "TYT Fizik • Dalgalar", title: "Dalgalarda Hız = Dalga Boyu × Frekans", subPoints: ["v = λ · f (Hız sadece ortama bağlı)", "f · T = 1 (Frekans × Periyot)", "Genlik (A) dalganın enerjisini gösterir"], captionLine: "Kaynak değişmedikçe frekans değişmez; derinlik arttıkça hız artar!", palette: "sky" },
  },
  {
    authorKey: "teacher_fizik",
    areaName: "AYT Fizik",
    targetGrade: "11. Sınıf",
    title: "Elektrostatik: Coulomb Kuvveti ve Elektrik Alan",
    caption: "İki yük arasındaki elektriksel kuvvet yüklerin çarpımıyla doğru, aralarındaki uzaklığın KARESİYLE ters orantılıdır (F = k·q₁·q₂ / d²).",
    visual: { type: "formula", badge: "AYT Fizik • Elektrik", title: "Elektriksel Kuvvet, Alan ve Potansiyel", formulas: [{ label: "Coulomb Kuvveti", expr: "F = k · q₁ · q₂ / d²" }, { label: "Elektrik Alan", expr: "E = k · q / d²   (Vektörel)" }, { label: "Elektriksel Potansiyel", expr: "V = k · q / d    (Skaler)" }, { label: "Paralel Levhalar", expr: "E = V / d   |   W = q · V" }], note: "Kuvvet ve Alan vektörel (yönlü), Potansiyel ve İş skalerdir!", palette: "violet" },
  },
  {
    authorKey: "teacher_fizik",
    areaName: "AYT Fizik",
    targetGrade: "12. Sınıf",
    title: "Çembersel Harekette Merkezcil Kuvvet",
    caption: "Merkezcil kuvvet yeni bir kuvvet değildir; ip gerilmesi, sürtünme veya yerçekiminin merkeze doğru net bileşkesidir!",
    visual: { type: "card", badge: "AYT Fizik • Çembersel Hareket", title: "Düzgün Çembersel Harekette 4 Kritik Bilgi", bullets: ["Hızın büyüklüğü sabit, yönü sürekli değiştiği için ivmeli harekettir", "Merkezcil ivme ve kuvvet daima merkeze yöneliktir", "F_m = m · v² / r = m · ω² · r", "Virajda güvenli dönüş için f_sürtünme ≥ F_merkezcil olmalı"], palette: "slate" },
  },

  // 8. teacher_kimya (Burak Ertaş - YKS Kimya)
  {
    authorKey: "teacher_kimya",
    areaName: "YKS Kimya",
    targetGrade: "9. Sınıf",
    title: "Periyodik Özelliklerin Değişim Yönleri",
    caption: "Soldan sağa ve aşağıdan yukarı gidildikçe Atom Yarıçapı KÜÇÜLÜR, İyonlaşma Enerjisi ve Elektronegatiflik ise GENELLİKLE ARTAR!",
    visual: { type: "comparison", badge: "TYT Kimya • Periyodik Cetvel", title: "Soldan Sağa vs Yukarıdan Aşağıya", leftTitle: "SOLDAN SAĞA (→)", leftItems: ["Atom yarıçapı KÜÇÜLÜR", "İyonlaşma enerjisi ARTAR (3 aşağı 5 yukarı!)", "Elektronegatiflik ARTAR", "Ametalik özellik ARTAR"], rightTitle: "YUKARIDAN AŞAĞIYA (↓)", rightItems: ["Katman sayısı ve çap ARTAR", "İyonlaşma enerjisi AZALIR", "Metalik aktiflik ARTAR", "Değerlik elektron sayısı SABİT"], palette: "teal" },
  },
  {
    authorKey: "teacher_kimya",
    areaName: "YKS Kimya",
    targetGrade: "10. Sınıf",
    title: "Kütlece Yüzde Derişim Hesaplama",
    caption: "Bir çözeltinin kütlece yüzde derişimi = (Çözünen Kütlesi / Toplam Çözelti Kütlesi) × 100 formülüyle bulunur.",
    visual: { type: "solved_example", badge: "TYT Kimya • Karışımlar", title: "Çözelti Derişimi Örnek Çözümü", question: "40 gram şeker ile 160 gram su karıştırılırsa oluşan çözelti kütlece % kaçlık olur?", steps: ["Toplam çözelti kütlesini bul: 40 + 160 = 200 gram", "Oranı kur: 40 / 200 = 20 / 100", "Yüzdeye çevir: %20"], answer: "Kütlece %20 şekerli su", palette: "emerald" },
  },
  {
    authorKey: "teacher_kimya",
    areaName: "AYT Kimya",
    targetGrade: "11. Sınıf",
    title: "Asit-Baz Titrasyonu ve Tam Nötralleşme",
    caption: "Tam nötralleşmede asitten gelen H⁺ mol sayısı bazdan gelen OH⁻ mol sayısına eşittir (Mₐ·Vₐ·zₐ = M_b·V_b·z_b).",
    visual: { type: "formula", badge: "AYT Kimya • Asit-Baz", title: "pH, pOH ve Nötralleşme Formülleri", formulas: [{ label: "25°C'de pH + pOH", expr: "pH + pOH = 14" }, { label: "pH Tanımı", expr: "pH = -log[H⁺]" }, { label: "Tam Nötralleşme", expr: "n(H⁺) = n(OH⁻)  ⇒  Mₐ·Vₐ·zₐ = M_b·V_b·z_b" }, { label: "K_su İyonlaşma Sabiti", expr: "[H⁺] · [OH⁻] = 10⁻¹⁴ (25°C)" }], note: "Eşdeğerlik noktasında kuvvetli asit + kuvvetli baz tuzu pH = 7 verir!", palette: "sky" },
  },
  {
    authorKey: "teacher_kimya",
    areaName: "AYT Kimya",
    targetGrade: "11. Sınıf",
    title: "Tepkime Hızını Etkileyen 5 Faktör",
    caption: "Katalizör aktivasyon enerjisini (Ea) düşürerek tepkimeyi hızlandırır; ancak tepkime entalpisini (ΔH) kesinlikle değiştirmez!",
    visual: { type: "card", badge: "AYT Kimya • Tepkime Hızı", title: "Tepkime Hızını Artıran Faktörler", bullets: ["Derişim artışı → Etkin çarpışma sayısını artırır", "Sıcaklık artışı → Hem endotermik hem ekzotermik tepkimeyi hızlandırır", "Katalizör → Ea'yı düşürür, ΔH'ı DEĞİŞTİRMEZ", "Temas yüzeyi → Katıyı toz haline getirmek hızı artırır"], palette: "amber" },
  },
  {
    authorKey: "teacher_kimya",
    areaName: "AYT Kimya",
    targetGrade: "12. Sınıf",
    title: "Organik Kimyada Fonksiyonel Gruplar",
    caption: "Alkol (-OH), Aldehit (-CHO), Keton (-CO-), Karboksilik Asit (-COOH) ve Ester (-COO-) gruplarını son ekleriyle tanıyın.",
    visual: { type: "card", badge: "AYT Organik Kimya", title: "Fonksiyonel Grupları Tanıma Rehberi", bullets: ["Alkol (-OH): Sonu '-ol' ile biter (Etanol: C₂H₅OH)", "Aldehit (-CHO): Sonu '-al' ile biter (Etanal)", "Karboksilik Asit (-COOH): Sonu '-oik asit' (Etanoik asit)", "Ester (-COO-): Alkol + Karboksilik asit tepkimesiyle oluşur"], palette: "violet" },
  },

  // 9. teacher_biyoloji (Selin Tunç - YKS Biyoloji)
  {
    authorKey: "teacher_biyoloji",
    areaName: "AYT Biyoloji",
    targetGrade: "11. Sınıf",
    title: "Sinir Hücresi (Nöron) ve İmpuls İletimi",
    caption: "Nöronda impuls iletimi dendritten aksona doğrudur (elektrokimyasal). Miyelin kılıf ve geniş akson çapı iletim hızını artırır!",
    visual: { type: "diagram", diagramType: "neuron", badge: "AYT Biyoloji • Sinir Sistemi", title: "Nöronda İmpuls İletimi & Miyelin Kılıf", subPoints: ["Dendrit → Hücre Gövdesi → Akson", "Miyelin kılıf atlamalı iletimle hızlandırır", "Sinapslarda iletim kimyasaldır (yavaş)"], captionLine: "Uyarının şiddeti impuls hızını DEĞİŞTİRMEZ, impuls sayısını artırır!", palette: "rose" },
  },
  {
    authorKey: "teacher_biyoloji",
    areaName: "AYT Biyoloji",
    targetGrade: "11. Sınıf",
    title: "Kalp ve Damarlar: Atardamar, Toplardamar, Kılcal Damar",
    caption: "Kan basıncı en yüksek atardamarda, kan akış hızı en düşük kılcal damarda (madde alışverişi için), toplam kesit alanı ise en büyük kılcal damardadır!",
    visual: { type: "comparison", badge: "AYT Biyoloji • Dolaşım", title: "Atardamar vs Toplardamar", leftTitle: "ATARDAMAR", leftItems: ["Kalpten kanı götürür", "Kan basıncı en yüksektir", "Genellikle temiz (O₂'li) kan taşır", "İstisna: Akciğer atardamarı kirli"], rightTitle: "TOPLARDAMAR", rightItems: ["Kalbe kan getirir", "Tek yönlü kapakçıklar vardır", "Genellikle kirli (CO₂'li) kan taşır", "İstisna: Akciğer toplardamarı temiz"], palette: "emerald" },
  },
  {
    authorKey: "teacher_biyoloji",
    areaName: "AYT Biyoloji",
    targetGrade: "11. Sınıf",
    title: "Solunum Sisteminde CO₂ Taşınması",
    caption: "Karbondioksitin yaklaşık %70'i kan plazmasında bikarbonat iyonları (HCO₃⁻) şeklinde, %23'ü hemoglobine bağlı taşınır.",
    visual: { type: "quote_tip", badge: "AYT Biyoloji • Solunum", bigStat: "%70", statLabel: "CO₂ plazmada HCO₃⁻ olarak taşınır", quote: "Oksijenin %98'i alyuvarda hemoglobine bağlı taşınır; karbondioksitin %70'i ise plazmada bikarbonat (HCO₃⁻) iyonu halinde taşınır.", footer: "Selin Tunç • Biyoloji", palette: "teal" },
  },
  {
    authorKey: "teacher_biyoloji",
    areaName: "AYT Biyoloji",
    targetGrade: "11. Sınıf",
    title: "Boşaltım Sistemi: Nefronda Süzülme, Geri Emilim, Salgılama",
    caption: "Sağlıklı bir insanın idrarında glikoz ve amino asit bulunmaz çünkü tamamı proksimal tüpte %100 geri emilir!",
    visual: { type: "timeline", badge: "AYT Biyoloji • Boşaltım", title: "Nefronda İdrar Oluşumunun 3 Aşaması", steps: [{ stepTitle: "1. Süzülme (Glomerulus → Bowman)", desc: "Yüksek kan basıncıyla su, glikoz, üre ve tuzlar süzülür (ATP harcanmaz)" }, { stepTitle: "2. Geri Emilim (Kanalcıklar)", desc: "Glikoz ve amino asitlerin %100'ü kana geri emilir (ATP harcanır)" }, { stepTitle: "3. Salgılama (Aktif Boşaltım)", desc: "İlaç atıkları, boyalar ve H⁺ iyonları aktif taşımayla atılır" }, { stepTitle: "4. İdrar Toplama", desc: "Üre, ürik asit, su ve fazla tuzlar havuzcuğa iletilir" }], palette: "indigo" },
  },
  {
    authorKey: "teacher_biyoloji",
    areaName: "YKS Biyoloji",
    targetGrade: "10. Sınıf",
    title: "Besin Piramidi: Üreticiden Tüketiciye Aktarım",
    caption: "Piramitte yukarı çıktıkça birey sayısı ve aktarılan enerji azalır, vücut büyüklüğü ve biyolojik birikim genellikle artar.",
    visual: { type: "diagram", diagramType: "pyramid", badge: "TYT Biyoloji • Ekoloji", title: "Besin Piramidi & Enerji Aktarımı", subPoints: ["Tabanda daima üreticiler vardır", "Her basamakta %10 enerji aktarılır", "Ayrıştırıcılar her basamakta görevli"], captionLine: "Zehirli madde birikimi (biyolojik birikim) piramidin en tepesinde en fazladır!", palette: "emerald" },
  },

  // 10. teacher_tarih (Serkan Polat - Tarih)
  {
    authorKey: "teacher_tarih",
    areaName: "YKS Tarih",
    targetGrade: "9. Sınıf",
    title: "İlk Türk Devletlerinde Devlet Yönetimi: Kut ve Kurultay",
    caption: "Hükümdara yönetme yetkisinin Tanrı tarafından verildiğine inanılmasına 'Kut Anlayışı', devlet işlerinin görüşüldüğü meclise 'Kurultay' denir.",
    visual: { type: "card", badge: "TYT-AYT Tarih • İlk Türkler", title: "İlk Türk Devletleri 4 Temel Kavram", bullets: ["Kut: Yönetme yetkisinin hanedana Tanrı'dan verilmesi", "Kurultay (Toy): Devlet meselelerinin görüşüldüğü danışma meclisi", "Töre: Sözlü hukuk kuralları (Hükümdar da töreye uymak zorunda!)", "İkili Teşkilat: Doğu (merkez) - Batı (yabgu) yönetim sistemi"], palette: "amber" },
  },
  {
    authorKey: "teacher_tarih",
    areaName: "YKS Tarih",
    targetGrade: "10. Sınıf",
    title: "Osmanlı Yükselme Dönemi Fetihleri",
    caption: "1453 İstanbul'un Fethi Orta Çağ'ı kapatıp Yeni Çağ'ı açarken; Mercidabık ve Ridaniye seferleriyle Halifelik Osmanlı'ya geçmiştir.",
    visual: { type: "timeline", badge: "TYT-AYT Tarih • Yükselme", title: "Osmanlı Yükselme Dönemi Dönüm Noktaları", steps: [{ stepTitle: "1453: İstanbul'un Fethi (Fatih)", desc: "Karadeniz-Akdeniz ticaret yolu ve toprak bütünlüğü sağlandı" }, { stepTitle: "1516-1517: Mısır Seferi (Yavuz)", desc: "Baharat Yolu ve Halifelik Osmanlı'ya geçti" }, { stepTitle: "1526: Mohaç Meydan Savaşı (Kanuni)", desc: "2 saatte Macaristan fethedildi, Orta Avrupa hakimiyeti kuruldu" }, { stepTitle: "1538: Preveze Deniz Zaferi", desc: "Akdeniz bir Türk gölü haline geldi" }], palette: "rose" },
  },
  {
    authorKey: "teacher_tarih",
    areaName: "LGS İnkılap Tarihi",
    targetGrade: "8. Sınıf",
    title: "I. Dünya Savaşı'nda Osmanlı Cepheleri",
    caption: "Taarruz cepheleri Kafkas ve Kanal ('K' harfiyle kodla!), savunma cepheleri ise Çanakkale, Irak, Suriye-Filistin ve Hicaz-Yemen'dir.",
    visual: { type: "comparison", badge: "LGS İnkılap • I. Dünya Savaşı", title: "Taarruz vs Savunma Cepheleri", leftTitle: "TAARRUZ CEPHELERİ (KK)", leftItems: ["Kafkas Cephesi (Rusya'ya karşı)", "Kanal Cephesi (Süveyş / İngiltere)", "Amaç: Toprak geri alma ve Turan", "Yardım cepheleri: Galiçya, Romanya"], rightTitle: "SAVUNMA CEPHELERİ", rightItems: ["Çanakkale (Kazandığımız tek cephe!)", "Irak (Kut'ül Amare zaferi)", "Hicaz-Yemen (Fahreddin Paşa)", "Suriye-Filistin (Mustafa Kemal)"], palette: "slate" },
  },
  {
    authorKey: "teacher_tarih",
    areaName: "LGS İnkılap Tarihi",
    targetGrade: "8. Sınıf",
    title: "Lozan Barış Antlaşması ile Çözülen ve Ertelenen Konular",
    caption: "Kapitülasyonlar ve Düyun-ı Umumiye kesin olarak kaldırıldı; Musul (Irak sınırı) ve Hatay sorunu ise Lozan sonrasına kaldı.",
    visual: { type: "card", badge: "İnkılap Tarihi • Lozan (1923)", title: "Lozan Barış Antlaşması 4 Önemli Sonuç", bullets: ["Kapitülasyonlar tamamen kaldırıldı (ekonomik bağımsızlık)", "Azınlıklar Türk vatandaşı sayıldı (iç işlere müdahale bitti)", "Savaş tazminatı olarak Yunanistan Karaağaç'ı verdi", "Musul, Boğazlar ve Hatay daha sonra lehimize çözüldü/gündeme geldi"], palette: "indigo" },
  },
  {
    authorKey: "teacher_tarih",
    areaName: "YKS Tarih",
    targetGrade: "11. Sınıf",
    title: "Tarih Biliminin Yöntemi: 5T Kuralı",
    caption: "Tarama (kaynak arama), Tasnif (sınıflandırma), Tahlil (çözümleme), Tenkit (eleştiri) ve Terkip (sentez) tarih araştırmasının 5 basamağıdır.",
    visual: { type: "quote_tip", badge: "TYT Tarih • Tarih Bilimi", bigStat: "5T", statLabel: "Tarama • Tasnif • Tahlil • Tenkit • Terkip", quote: "Tarihi olaylar günümüzün değer yargılarıyla değil, olayın yaşandığı dönemin şartlarına göre değerlendirilmelidir.", footer: "Serkan Polat • Tarih Öğretmeni", palette: "amber" },
  },

  // 11. teacher_cografya (Gamze Öztürk - Coğrafya)
  {
    authorKey: "teacher_cografya",
    areaName: "YKS Coğrafya",
    targetGrade: "9. Sınıf",
    title: "Harita Ölçek Hesaplaması: Gerçek Uzunluk ve Alan",
    caption: "Ölçek paydası büyüdükçe harita küçülür, ayrıntıyı gösterme gücü azalır; ancak hata oranı artar!",
    visual: { type: "solved_example", badge: "TYT Coğrafya • Harita", title: "Haritada Gerçek Uzunluk Hesabı", question: "1/500.000 ölçekli bir haritada 8 cm olarak ölçülen iki şehir arası gerçekte kaç km'dir?", steps: ["500.000 cm'yi km'ye çevir (5 sıfır sil): 1 cm = 5 km", "Gerçek Uzunluk = Harita Uzunluğu × Ölçek Paydası", "8 cm × 5 km = 40 km"], answer: "Gerçek uzunluk = 40 km", palette: "emerald" },
  },
  {
    authorKey: "teacher_cografya",
    areaName: "YKS Coğrafya",
    targetGrade: "10. Sınıf",
    title: "Nüfus Piramitleri: Gelişmiş vs Gelişmekte Olan Ülke",
    caption: "Tabanı geniş üçgen piramit yüksek doğum ve genç nüfusu (gelişmekte olan); arı kovanı veya çan şekli ise düşük doğum ve yaşlı nüfusu (gelişmiş) gösterir.",
    visual: { type: "comparison", badge: "TYT Coğrafya • Nüfus", title: "Geniş Tabanlı vs Arı Kovanı Piramit", leftTitle: "ÜÇGEN (Geniş Taban)", leftItems: ["Doğum ve ölüm oranı yüksek", "Genç bağımlı nüfus fazla", "Ortalama yaşam süresi kısa", "Gelişmekte olan ülkeler"], rightTitle: "ARI KOVANI (Dar Taban)", rightItems: ["Doğum oranı çok düşük", "Yaşlı nüfus oranı yüksek", "Ortalama yaşam süresi uzun", "Gelişmiş ülkeler (İsveç, Almanya)"], palette: "sky" },
  },
  {
    authorKey: "teacher_cografya",
    areaName: "YKS Coğrafya",
    targetGrade: "10. Sınıf",
    title: "Türkiye'de Doğal Afetler ve Risk Bölgeleri",
    caption: "Türkiye'de en çok can kaybına neden olan afet Deprem, sayısal olarak en sık görülen afet ise Heyelandır (özellikle Karadeniz'de)!",
    visual: { type: "card", badge: "TYT Coğrafya • Doğal Afetler", title: "Türkiye'de Afetlerin Dağılışı", bullets: ["Deprem: KAF, BAF ve DAF fay hatları boyunca yüksek risk", "Heyelan: Eğim + Yağış + Killi toprak → Doğu Karadeniz", "Çığ: Eğimli karlı yamaçlar → Doğu Anadolu", "Orman Yangını: Yaz kuraklığı → Akdeniz ve Ege"], palette: "rose" },
  },
  {
    authorKey: "teacher_cografya",
    areaName: "YKS Coğrafya",
    targetGrade: "10. Sınıf",
    title: "Büyük Ölçekli vs Küçük Ölçekli Harita Farkları",
    caption: "1/20.000 büyük ölçekli, 1/2.000.000 küçük ölçeklidir. Payda ne kadar küçükse harita o kadar ayrıntılıdır!",
    visual: { type: "comparison", badge: "TYT Coğrafya • Ölçek", title: "Büyük Ölçek vs Küçük Ölçek", leftTitle: "BÜYÜK ÖLÇEK (1/20.000)", leftItems: ["Payda küçüktür", "Dar alanları gösterir", "Ayrıntı gücü YÜKSEKTİR", "Bozulma oranı azdır"], rightTitle: "KÜÇÜK ÖLÇEK (1/2.000.000)", rightItems: ["Payda büyüktür", "Geniş alanları (kıta) gösterir", "Ayrıntı gücü DÜŞÜKTÜR", "İzohips aralığı büyüktür"], palette: "teal" },
  },
  {
    authorKey: "teacher_cografya",
    areaName: "YKS Coğrafya",
    targetGrade: "11. Sınıf",
    title: "Türkiye'de Tarım Ürünleri ve İklim Seçiciliği",
    caption: "Çay ve fındık Karadeniz'de, zeytin ve turunçgil Akdeniz-Ege kıyılarında, buğday ve şeker pancarı ise İç Anadolu'da yoğunlaşır.",
    visual: { type: "card", badge: "AYT Coğrafya • Türkiye Ekonomisi", title: "Bölgelere Göre Öne Çıkan Ürünler", bullets: ["Karadeniz: Çay (%100 Doğu Karadeniz), Fındık, Mısır", "Ege: Zeytin, Üzüm, İncir, Haşhaş, Tütün", "Akdeniz: Muz, Turunçgil, Yer Fıstığı, Seracılık", "Güneydoğu Anadolu: Kırmızı Mercimek, Antep Fıstığı, Pamuk"], palette: "amber" },
  },

  // 12. teacher_ingilizce (Melis Korkmaz - İngilizce)
  {
    authorKey: "teacher_ingilizce",
    areaName: "5-8. Sınıf İngilizce",
    targetGrade: "8. Sınıf",
    title: "Modals: Must, Have to ve Should Farkı",
    caption: "Should tavsiye verirken ('You should study regularly'), must ve have to zorunluluk bildirir; ancak mustn't 'yasak', don't have to ise 'gerek yok' demektir!",
    visual: { type: "comparison", badge: "İngilizce • Modals", title: "Mustn't vs Don't Have To", leftTitle: "MUSTN'T (YASAK)", leftItems: ["Kesinlikle yapmamalısın!", "Kural veya tehlike bildirir", "You mustn't cheat in exams.", "Olumsuz zorunluluktur"], rightTitle: "DON'T HAVE TO (GEREK YOK)", rightItems: ["Yapmak zorunda değilsin", "İstersen yapabilirsin", "You don't have to come early.", "Zorunluluk yoktur"], palette: "rose" },
  },
  {
    authorKey: "teacher_ingilizce",
    areaName: "9-12. Sınıf İngilizce",
    targetGrade: "10. Sınıf",
    title: "If Clauses (Conditionals): Type 0, 1 ve 2",
    caption: "Type 1 gerçekleşebilir gelecek ihtimalleri (If it rains, I will stay), Type 2 ise hayali şimdiki zaman durumları (If I were you...) için kullanılır.",
    visual: { type: "formula", badge: "İngilizce • Conditionals", title: "If Clauses (Koşul Cümleleri) Özeti", formulas: [{ label: "Type 0 (Genel Gerçekler)", expr: "If + Present Simple , Present Simple" }, { label: "Type 1 (Olası Gelecek)", expr: "If + Present Simple , will + V1" }, { label: "Type 2 (Hayali / Şimdiki)", expr: "If + Past Simple (V2) , would + V1" }, { label: "Type 3 (Geçmiş Pişmanlık)", expr: "If + Past Perfect , would have + V3" }], note: "If'li cümleciğin içinde kesinlikle 'will' veya 'would' kullanılmaz!", palette: "sky" },
  },
  {
    authorKey: "teacher_ingilizce",
    areaName: "9-12. Sınıf İngilizce",
    targetGrade: "10. Sınıf",
    title: "Passive Voice (Edilgen Çatı): be + V3",
    caption: "İşi kimin yaptığı değil, yapılan işin kendisi önemliyse Passive Voice (am/is/are + V3 veya was/were + V3) kullanırız.",
    visual: { type: "solved_example", badge: "İngilizce • Passive Voice", title: "Active Cümleyi Passive Yapma", question: "'Shakespeare wrote Hamlet in 1600.' cümlesini Passive Voice'a çevirin.", steps: ["Nesneyi (Hamlet) başa özne olarak getir", "Zamanı koru (wrote = Past Simple → was/were + V3)", "Fiilin 3. halini ekle: 'Hamlet was written by Shakespeare in 1600.'"], answer: "Hamlet was written by Shakespeare.", palette: "teal" },
  },
  {
    authorKey: "teacher_ingilizce",
    areaName: "5-8. Sınıf İngilizce",
    targetGrade: "8. Sınıf",
    title: "Relative Clauses: Who, Which, Where, Whose",
    caption: "İnsanları nitelerken 'who', nesne ve hayvanları nitelerken 'which', yer bildirirken 'where', sahiplik bildirirken 'whose' kullanırız.",
    visual: { type: "card", badge: "İngilizce • Relative Clauses", title: "Bağlaç Seçiminde 4 Net Kural", bullets: ["WHO → İnsanlar için ('The teacher who helped me')", "WHICH → Nesneler ve hayvanlar için ('The book which I read')", "WHERE → Yer/mekan için ('The school where I study')", "WHOSE → Sahiplik ('The boy whose bag is blue')"], palette: "indigo" },
  },
  {
    authorKey: "teacher_ingilizce",
    areaName: "İngilizce Temel Seviye",
    targetGrade: "7. Sınıf",
    title: "Günlük Konuşmada En Sık Kullanılan 4 Phrasal Verb",
    caption: "Give up (pes etmek), look forward to (dört gözle beklemek), figure out (çözmek/anlamak) ve keep up (devam ettirmek) kelimelerini cümlede kullanın!",
    visual: { type: "card", badge: "İngilizce • Phrasal Verbs", title: "4 Altın Phrasal Verb", bullets: ["Give up: Vazgeçmek / Pes etmek ('Never give up!')", "Figure out: Çözümlemek, anlamak ('I figured out the problem')", "Look forward to: Sabırsızlıkla beklemek", "Keep up with: Ayak uydurmak, tempoyu korumak"], palette: "violet" },
  },

  // 13. teacher_almanca (Hakan Uzun - Almanca)
  {
    authorKey: "teacher_almanca",
    areaName: "9-12. Sınıf Almanca",
    targetGrade: "9. Sınıf",
    title: "Almancada Düzenli Fiil Çekimi (Präsens)",
    caption: "Fiil kökünden '-en' ekini atın ve sırasıyla ich (-e), du (-st), er/sie/es (-t), wir (-en), ihr (-t), sie/Sie (-en) eklerini getirin!",
    visual: { type: "formula", badge: "Almanca • Fiil Çekimi", title: "Düzenli Fiil Çekim Tablosu (lernen)", formulas: [{ label: "ich / du", expr: "ich lern-e   |   du lern-st" }, { label: "er / sie / es", expr: "er lern-t   |   es lern-t" }, { label: "wir / ihr", expr: "wir lern-en   |   ihr lern-t" }, { label: "sie / Sie (Nezaket)", expr: "sie lern-en   |   Sie lern-en" }], note: "Düz cümlede çekimli fiil daima 2. pozisyonda yer alır!", palette: "amber" },
  },
  {
    authorKey: "teacher_almanca",
    areaName: "9-12. Sınıf Almanca",
    targetGrade: "10. Sınıf",
    title: "Almanca Modal Fiiller: können, müssen, wollen",
    caption: "Modal fiil 2. sıraya çekimli olarak gelir, asıl fiil ise mastar (-en) halinde cümlenin EN SONUNA gider!",
    visual: { type: "card", badge: "Almanca • Modalverben", title: "Cümle Çerçevesi (Satzklammer) Kuralı", bullets: ["können (-ebilmek): 'Ich kann Deutsch sprechen.'", "müssen (zorunda olmak): 'Wir müssen heute lernen.'", "wollen (istemek): 'Er will Arzt werden.'", "Asıl fiil mastar olarak daima cümlenin sonundadır!"], palette: "sky" },
  },
  {
    authorKey: "teacher_almanca",
    areaName: "9-12. Sınıf Almanca",
    targetGrade: "11. Sınıf",
    title: "Akkusativ (-i Hali) vs Dativ (-e/-de Hali)",
    caption: "Akkusativ'de sadece maskulin artikel 'der → den' olur; Dativ'de ise 'der/das → dem', 'die → der' ve çoğul 'die → den (+n)' şeklinde değişir.",
    visual: { type: "comparison", badge: "Almanca • İsim Halleri", title: "Akkusativ vs Dativ Artikelleri", leftTitle: "AKKUSATIV (Wen?/Was?)", leftItems: ["der → DEN (Tek değişen!)", "die → die", "das → das", "ein → einen"], rightTitle: "DATIV (Wem?/Wo?)", rightItems: ["der → DEM", "die → DER", "das → DEM", "die (Pl.) → DEN (+n)"], palette: "teal" },
  },
  {
    authorKey: "teacher_almanca",
    areaName: "5-8. Sınıf Almanca",
    targetGrade: "6. Sınıf",
    title: "Almancada Saatler ve Günlük Rutin",
    caption: "Resmi saatte 'Es ist 14 Uhr 30', günlük dilde ise 'Es ist halb drei' (saat 2 buçuk = 3'ün yarısı!) ifadesi kullanılır.",
    visual: { type: "quote_tip", badge: "Almanca • Saatler", bigStat: "halb 3", statLabel: "Saat 02:30 (Üçe yarım var!)", quote: "Almancada 'halb drei' saat 3 buçuk değil, 2 buçuk (3'e yarım saat kala) anlamına gelir. Bu farka dikkat et!", footer: "Hakan Uzun • Almanca", palette: "rose" },
  },
  {
    authorKey: "teacher_almanca",
    areaName: "9-12. Sınıf Almanca",
    targetGrade: "11. Sınıf",
    title: "Perfekt (Geçmiş Zaman): haben vs sein",
    caption: "Hareket veya durum değişikliği bildiren fiiller (gehen, fahren, kommen) 'sein', diğer fiillerin çoğu ise 'haben' yardımcı fiiliyle Perfekt yapılır.",
    visual: { type: "card", badge: "Almanca • Perfekt", title: "Perfekt Kurulumunda 4 Kural", bullets: ["haben / sein 2. sırada çekimlenir", "Partizip II (ge-...-t / -en) cümle sonuna gider", "Hareket fiilleri (gehen→ist gegangen) 'sein' alır", "Çoğu fiil (machen→hat gemacht) 'haben' alır"], palette: "indigo" },
  },

  // 14. teacher_felsefe (Pelin Eren - Felsefe)
  {
    authorKey: "teacher_felsefe",
    areaName: "YKS Felsefe",
    targetGrade: "10. Sınıf",
    title: "İlk Çağ Doğa Filozofları ve Arkhe Problemi",
    caption: "Thales 'Su', Anaksimenes 'Hava', Herakleitos ise sürekli değişimi simgeleyen 'Ateş'i evrenin ilk maddesi (arkhe) kabul etmiştir.",
    visual: { type: "card", badge: "TYT Felsefe • İlk Çağ", title: "İlk Neden (Arkhe) Arayışı", bullets: ["Thales: Her şeyin temeli SU'dur", "Anaksimenes: Evrenin ana maddesi HAVA'dır", "Herakleitos: 'Aynı nehirde iki kez yıkanılmaz' (Ateş / Değişim)", "Demokritos: Her şey bölünemeyen ATOMLARDAN oluşur"], palette: "violet" },
  },
  {
    authorKey: "teacher_felsefe",
    areaName: "YKS Felsefe",
    targetGrade: "11. Sınıf",
    title: "Aydınlanma Felsefesi: 'Aklını Kullanma Cesaretini Göster!'",
    caption: "Kant'a göre Aydınlanma, insanın kendi suçu ile düşmüş olduğu ergin olmama durumundan aklını kullanarak kurtulmasıdır.",
    visual: { type: "quote_tip", badge: "11. Sınıf Felsefe • Aydınlanma", bigStat: "AKIL", statLabel: "Sapere Aude! (Bilmeye Cesaret Et)", quote: "Aydınlanma, insanın başkasının kılavuzluğu olmadan kendi aklını kullanma cesaretini gösterebilmesidir.", footer: "Pelin Eren • Felsefe", palette: "indigo" },
  },
  {
    authorKey: "teacher_felsefe",
    areaName: "Felsefe ve Mantık",
    targetGrade: "11. Sınıf",
    title: "Bilim Felsefesi: Tümevarım vs Yanlışlanabilirlik",
    caption: "Karl Popper'a göre bir kuramı bilimsel yapan şey doğrulanabilmesi değil, deney ve gözlemle YANLIŞLANABİLİR olmasıdır!",
    visual: { type: "comparison", badge: "Felsefe • Bilim Felsefesi", title: "Klasik Pozitivizm vs Karl Popper", leftTitle: "DOĞRULAMACILIK", leftItems: ["Önerme gözlemle doğrulanmalı", "Tümevarım yöntemi esastır", "Doğrulanamayan anlamsızdır", "Viyana Çevresi (Carnap)"], rightTitle: "YANLIŞLAMACILIK", rightItems: ["Bilim yanlışlanabilir olmalıdır", "'Bütün kuğular beyazdır' örneği", "Tek siyah kuğu teoriyi çürütür", "Karl Popper yaklaşımı"], palette: "teal" },
  },
  {
    authorKey: "teacher_felsefe",
    areaName: "YKS Felsefe",
    targetGrade: "10. Sınıf",
    title: "Siyaset Felsefesi: Devletin Kaynağı ve Ütopyalar",
    caption: "Hobbes, Locke ve Rousseau devletin 'Toplumsal Sözleşme' ile kurulduğunu savunur. İstenen ve korkulan (distopya) ütopyaları ayırt edin.",
    visual: { type: "card", badge: "TYT Felsefe • Siyaset", title: "Ütopyalar ve Distopyalar", bullets: ["Platon (Devlet) & Thomas More (Ütopya): İdeal toplum düzeni", "Farabi (El-Medinetü'l Fazıla): Erdemli şehir", "George Orwell (1984) & Huxley (Cesur Yeni Dünya): Distopya", "Toplumsal Sözleşme: Bireyler haklarını ortak iradeye devreder"], palette: "slate" },
  },
  {
    authorKey: "teacher_felsefe",
    areaName: "Felsefe ve Mantık",
    targetGrade: "12. Sınıf",
    title: "Klasik Mantıkta Akıl İlkeleri",
    caption: "Özdeşlik (A, A'dır), Çelişmezlik (A, aynı anda hem A hem A-değil olamaz) ve Üçüncü Halin İmkansızlığı mantığın 3 temel direğidir.",
    visual: { type: "formula", badge: "12. Sınıf Mantık • İlkeler", title: "Klasik Mantığın 4 Temel İlkesi", formulas: [{ label: "1. Özdeşlik İlkesi", expr: "A = A   (Bir şey ne ise odur)" }, { label: "2. Çelişmezlik İlkesi", expr: "¬(A ∧ ¬A)  (Hem doğru hem yanlış olamaz)" }, { label: "3. Üçüncü Halin İmkansızlığı", expr: "A ∨ ¬A  (Ya doğrudur ya yanlıştır)" }, { label: "4. Yeter-Sebep İlkesi", expr: "Her yargının yeterli bir dayanağı vardır" }], note: "Mantık sorularında 'tutarlılık' iki önermenin aynı anda doğru olabilmesidir!", palette: "violet" },
  },

  // 15. teacher_pdr (Deniz Aydın - PDR & Sınav Koçluğu)
  {
    authorKey: "teacher_pdr",
    areaName: "Sınav Stresi Yönetimi",
    targetGrade: "Hepsi (Tüm Sınıflar)",
    title: "Sınav Kaygısına Karşı 4-7-8 Nefes Tekniği",
    caption: "Sınav kitapçığı dağıtılmadan önce kalp atışınız hızlanırsa 4 saniye nefes alın, 7 saniye tutun ve 8 saniyede yavaşça verin. Parasempatik sinir sistemi anında devreye girer.",
    visual: { type: "timeline", badge: "PDR • Kaygı Yönetimi", title: "4-7-8 Sakinleşme Nefes Döngüsü", steps: [{ stepTitle: "4 Saniye: Burundan Derin Nefes Al", desc: "Karnının şiştiğini hissederek yavaşça nefes çek" }, { stepTitle: "7 Saniye: Nefesi İçinde Tut", desc: "Omuzlarını gevşet ve zihnini tek noktaya topla" }, { stepTitle: "8 Saniye: Ağızdan Yavaşça Ver", desc: "Tüm gerginliği dışarı bırakarak nefesi boşalt" }, { stepTitle: "3 Tekrar: Sıfırlanmış Odak", desc: "Kalp ritmin dengelenir, ilk soruya sakin başlarsın" }], palette: "teal" },
  },
  {
    authorKey: "teacher_pdr",
    areaName: "YKS Tercih ve Kariyer Koçluğu",
    targetGrade: "12. Sınıf",
    title: "Tercih Döneminde Altın Kural: Puan Değil Başarı Sırası!",
    caption: "Sınavın zorluk derecesi her yıl değiştiği için ham puanlar oynar; üniversite yerleştirmelerinde daima BAŞARI SIRALAMASI esas alınır.",
    visual: { type: "quote_tip", badge: "YKS Rehberlik • Tercih", bigStat: "SIRALAMA", statLabel: "Puana değil başarı sırasına göre tercih yap", quote: "Sınav zor olduğunda puanlar düşer ama senin sıran değişmez. Her yıl tercih listeni mutlaka başarı sıralamasına göre oluştur!", footer: "Deniz Aydın • PDR Uzmanı", palette: "indigo" },
  },
  {
    authorKey: "teacher_pdr",
    areaName: "Dijital Denge",
    targetGrade: "8. Sınıf",
    title: "Uyku ve Hafıza İlişkisi: Gece Çalışması Neden Verimsizdir?",
    caption: "Gün içinde öğrendiğimiz bilgiler derin uyku (REM) sırasında kısa süreli bellekten uzun süreli belleğe aktarılır. Uykusuz kalmak öğrenmeyi siler!",
    visual: { type: "card", badge: "PDR • Uyku & Öğrenme", title: "Kaliteli Öğrenme İçin 4 Uyku Kuralı", bullets: ["23:00 - 02:00 arası büyüme ve bellek pekişme penceresidir", "Yatmadan 45 dk önce telefon ve mavi ışığı kapat", "Sınav dönemi günde 7,5 - 8,5 saat uyku şart", "Sabah 07:00'de uyanan beyin, sınav saatinde tam uyanık olur"], palette: "violet" },
  },
  {
    authorKey: "teacher_pdr",
    areaName: "LGS Çalışma Programı Koçluğu",
    targetGrade: "8. Sınıf",
    title: "SMART Hedef Belirleme: 'Çok Çalışacağım' Deme, Ölç!",
    caption: "'Bugün matematik çalışacağım' belirsiz bir hedeftir; 'Bugün 18:00'de üslü ifadelerden 20 yeni nesil soru çözüp yanlışları inceleyeceğim' ise SMART hedeftir.",
    visual: { type: "comparison", badge: "Koçluk • Hedef Belirleme", title: "Belirsiz vs Ölçülebilir Hedef", leftTitle: "BELİRSİZ HEDEF", leftItems: ["'Bugün çok ders çalışacağım'", "'Matematikten soru çözerim'", "Ne zaman biteceği belli değil", "Akşam vicdan azabı bırakır"], rightTitle: "SMART HEDEF", rightItems: ["'20 üslü sayı + 15 paragraf'", "'18:00 - 19:15 arası 2 blok'", "Ölçülebilir ve somut", "Tamamlanınca başarı hissi verir"], palette: "emerald" },
  },
  {
    authorKey: "teacher_pdr",
    areaName: "Rehber Öğretmen: Aile İletişimi",
    targetGrade: "Hepsi (Tüm Sınıflar)",
    title: "Tükenmişlik (Burnout) Belirtileri ve Mola Hakkı",
    caption: "Hiç ara vermeden çalışmak verimi artırır gibi görünse de 3. haftada odak tükenmesine yol açar. Haftada yarım gün tamamen ders dışı dinlenme planlayın.",
    visual: { type: "card", badge: "PDR • Ruh Sağlığı", title: "Tükenmişliği Önleyen 4 Denge Adımı", bullets: ["Haftada en az yarım günü tamamen kendine/hobine ayır", "Günlük 20 dk açık hava yürüyüşü dopamini dengeler", "Deneme netin düştüğünde kendini değil yöntemini sorgula", "Sosyal destek ve arkadaş sohbetlerini tamamen kesme"], palette: "rose" },
  },

  // 16. teacher_sinif (Esra Demirbaş - Sınıf Öğretmeni)
  {
    authorKey: "teacher_sinif",
    areaName: "4. Sınıf Matematik",
    targetGrade: "4. Sınıf",
    title: "Bölme İşlemi ve Sağlaması: Bölünen = Bölen × Bölüm + Kalan",
    caption: "Bölme işleminde kalan her zaman bölenden KÜÇÜK olmalıdır! İşlemi bitirdikten sonra mutlaka sağlamasını yaparak cevabınızdan emin olun.",
    visual: { type: "solved_example", badge: "4. Sınıf Matematik • Bölme", title: "Bölme İşlemi Sağlaması Nasıl Yapılır?", question: "Bir bölme işleminde bölen 7, bölüm 14 ve kalan 5 ise bölünen sayı kaçtır?", steps: ["Kuralı hatırla: Bölünen = (Bölen × Bölüm) + Kalan", "Önce çarpma yap: 7 × 14 = 98", "Kalanı ekle (5 < 7 uygun ✓): 98 + 5 = 103"], answer: "Bölünen = 103", palette: "amber" },
  },
  {
    authorKey: "teacher_sinif",
    areaName: "3. Sınıf Matematik",
    targetGrade: "3. Sınıf",
    title: "Doğal Sayıları En Yakın Onluğa ve Yüzlüğe Yuvarlama",
    caption: "Birler basamağı 1-2-3-4 ise kendi onluğunda kalır; 5-6-7-8-9 ise bir üst onluğa yuvarlanır!",
    visual: { type: "card", badge: "3. Sınıf Matematik • Yuvarlama", title: "Sayı Yuvarlamada 5 Sınırı Kuralı", bullets: ["Onluğa yuvarlarken birler basamağına bak", "Birler basamağı < 5 ise aşağı (34 → 30)", "Birler basamağı ≥ 5 ise yukarı (35 → 40)", "Yüzlüğe yuvarlarken onlar basamağına (50 sınırı) bak"], palette: "sky" },
  },
  {
    authorKey: "teacher_sinif",
    areaName: "4. Sınıf Matematik",
    targetGrade: "4. Sınıf",
    title: "Çevre Uzunluğu vs Alan Kavramı",
    caption: "Bir bahçenin etrafına tel çekmek ÇEVRE, içine çim ekmek veya halı sermek ise ALAN hesabıdır!",
    visual: { type: "comparison", badge: "4. Sınıf • Geometri", title: "Çevre mi Alan mı?", leftTitle: "ÇEVRE (Dış Sınır)", leftItems: ["Şeklin dış kenarları toplamı", "Örn: Bahçe etrafına çit çekme", "Birim: cm, m, km", "Dikdörtgen: 2 × (a + b)"], rightTitle: "ALAN (İç Yüzey)", rightItems: ["Şeklin kapladığı iç yüzey", "Örn: Odaya halı / fayans döşeme", "Birim: cm², m²", "Dikdörtgen: a × b"], palette: "emerald" },
  },
  {
    authorKey: "teacher_sinif",
    areaName: "1-4. Sınıf Türkçe",
    targetGrade: "2. Sınıf",
    title: "İlkokulda Sesli Okuma ve Vurgu-Tonlama Çalışması",
    caption: "Nokta görünce dur, virgül görünce yarım nefes al, soru işaretinde sesini yükselt! Noktalama işaretlerine uyarak okumak anlamayı ikiye katlar.",
    visual: { type: "card", badge: "İlkokul Türkçe • Okuma", title: "Akıcı Okuma İçin 4 Altın Kural", bullets: ["Nokta (.): Tam dur ve sesini alçalt", "Virgül (,): Kısa nefes al, cümleyi bölmeden devam et", "Soru İşareti (?): Sesini soru tonuyla yükselt", "Günde 15 dk parmakla değil gözle takip ederek oku"], palette: "rose" },
  },
  {
    authorKey: "teacher_sinif",
    areaName: "1-4. Sınıf Hayat Bilgisi",
    targetGrade: "3. Sınıf",
    title: "Trafik Kuralları ve Yaya Güvenliği",
    caption: "Karşıdan karşıya geçerken mutlaka önce SOLA, sonra SAĞA, tekrar SOLA bakarak yaya geçidini kullanmalıyız.",
    visual: { type: "timeline", badge: "Hayat Bilgisi • Güvenlik", title: "Güvenli Karşıdan Karşıya Geçiş", steps: [{ stepTitle: "1. Kaldırımda Dur", desc: "Yaya geçidi veya trafik ışığı olan noktada bekle" }, { stepTitle: "2. Sola - Sağa - Sola Bak", desc: "Tüm araçların tamamen durduğundan emin ol" }, { stepTitle: "3. Göz Teması Kur", desc: "Sürücünün seni gördüğünden emin olduktan sonra yürü" }, { stepTitle: "4. Koşmadan Geç", desc: "Dikkatini telefona veya oyuna vermeden karşıya ulaş" }], palette: "indigo" },
  },

  // 17. teacher_bilisim (Emre Yaman - Bilişim & Kodlama)
  {
    authorKey: "teacher_bilisim",
    areaName: "Kodlama ve Algoritma",
    targetGrade: "9. Sınıf",
    title: "Bilgisayarların Dili: İkili (Binary) Sayı Sistemi",
    caption: "Bilgisayarlar tüm metin, resim ve videoları yalnızca 0 ve 1'lerden oluşan ikili (binary) sistemle işler. 1 byte = 8 bit'tir!",
    visual: { type: "solved_example", badge: "Bilişim • Binary Sistem", title: "10'luk Sayıyı Binary'ye (2'lik) Çevirme", question: "13 sayısı ikili (binary) sayı sisteminde nasıl yazılır?", steps: ["2'nin kuvvetlerini yaz: 8 - 4 - 2 - 1", "13'ü oluşturanları seç: 8 + 4 + 0 + 1 = 13", "Seçilenlere 1, seçilmeyene 0 koy: 1 1 0 1"], answer: "(13)₁₀ = (1101)₂", palette: "sky" },
  },
  {
    authorKey: "teacher_bilisim",
    areaName: "Lise Kodlama",
    targetGrade: "10. Sınıf",
    title: "Python'da Karar Yapıları: if - elif - else",
    caption: "Programınızın farklı durumlara farklı tepkiler vermesi için if-elif-else kullanın. Python'da girinti (4 boşluk indentation) sözdiziminin parçasıdır!",
    visual: { type: "formula", badge: "Python • Koşullar", title: "if - elif - else Koşul Yapısı", formulas: [{ label: "İlk Koşul", expr: "if puan >= 85:  print('Pekiyi')" }, { label: "Alternatif Koşul", expr: "elif puan >= 70:  print('İyi')" }, { label: "Diğer Tüm Durumlar", expr: "else:  print('Tekrar Çalış')" }, { label: "Mantıksal Bağlaçlar", expr: "and (ve)  |  or (veya)  |  not (değil)" }], note: "Eşitlik kontrolünde '=' değil çift eşittir '==' kullanılır!", palette: "slate" },
  },
  {
    authorKey: "teacher_bilisim",
    areaName: "Ortaokul Kodlama",
    targetGrade: "7. Sınıf",
    title: "Fonksiyonlar: Aynı Kodu Tekrar Yazma (DRY İlkesi)",
    caption: "Bir işlemi birden fazla yerde kullanacaksanız 'def' ile bir fonksiyon tanımlayın; kodunuz hem kısalır hem hatasız olur!",
    visual: { type: "card", badge: "Kodlama • Fonksiyonlar", title: "Neden Fonksiyon (def) Kullanmalıyız?", bullets: ["DRY (Don't Repeat Yourself): Kod tekrarını önler", "Büyük problemi küçük, okunabilir parçalara böler", "Parametre alarak farklı verilerle çalışabilir", "Hata ayıklamayı (debugging) çok kolaylaştırır"], palette: "indigo" },
  },
  {
    authorKey: "teacher_bilisim",
    areaName: "Dijital Vatandaşlık",
    targetGrade: "8. Sınıf",
    title: "Siber Güvenlik: Güçlü Şifre ve 2FA Koruması",
    caption: "Doğum tarihi veya '123456' gibi şifreler saniyeler içinde kırılır. Her hesap için en az 12 karakterli özgün şifre + İki Aşamalı Doğrulama (2FA) kullanın.",
    visual: { type: "card", badge: "Dijital Güvenlik • 2FA", title: "Hesabını Korumanın 4 Altın Kuralı", bullets: ["En az 12 karakter: Büyük-küçük harf, rakam ve sembol", "Her platformda farklı şifre kullan", "İki Aşamalı Doğrulamayı (2FA) mutlaka aç", "Şüpheli linklere tıklamadan önce alan adını kontrol et"], palette: "emerald" },
  },
  {
    authorKey: "teacher_bilisim",
    areaName: "Yapay Zeka",
    targetGrade: "11. Sınıf",
    title: "Veri Görselleştirme: Hangi Veri İçin Hangi Grafik?",
    caption: "Zaman içindeki değişimi göstermek için Çizgi Grafiği, kategorileri kıyaslamak için Sütun Grafiği, oranları göstermek için Pasta Grafiği seçin.",
    visual: { type: "comparison", badge: "Veri Bilimi • Grafikler", title: "Çizgi vs Sütun Grafiği", leftTitle: "ÇİZGİ GRAFİĞİ", leftItems: ["Zaman içindeki değişim", "Örn: Aylık deneme net artışı", "Trend ve eğilimi gösterir", "Sürekli veriler için ideal"], rightTitle: "SÜTUN GRAFİĞİ", rightItems: ["Kategorileri karşılaştırma", "Örn: Derslere göre doğru sayısı", "Büyüklük farkını net gösterir", "Ayrık veriler için ideal"], palette: "violet" },
  },

  // 18. teacher_kpss (Sinan Acar - KPSS & DGS Matematik)
  {
    authorKey: "teacher_kpss",
    areaName: "KPSS Genel Yetenek",
    targetGrade: "Hepsi (Tüm Sınıflar)",
    title: "Kar-Zarar Problemleri: Maliyet 100 TL Yöntemi",
    caption: "Alış/maliyet fiyatına 100 TL diyerek %20 kar (120 TL) ve ardından %10 indirim (120 - 12 = 108 TL → %8 kar) işlemlerini hatasız çözün!",
    visual: { type: "solved_example", badge: "KPSS Matematik • Kar-Zarar", title: "Kar Üzerinden İndirim Tuzağı", question: "%25 karla satılan bir ürüne satış fiyatı üzerinden %20 indirim yapılırsa son kar-zarar durumu ne olur?", steps: ["Maliyete 100 TL de → %25 karlı satış = 125 TL", "125 TL'nin %20 indirimini hesapla: 125 × 20/100 = 25 TL", "Yeni satış fiyatı: 125 - 25 = 100 TL (Maliyete eşit!)"], answer: "Ne kar ne zarar (%0)", palette: "amber" },
  },
  {
    authorKey: "teacher_kpss",
    areaName: "DGS Matematik",
    targetGrade: "Hepsi (Tüm Sınıflar)",
    title: "İşçi ve Havuz Problemlerinde EKOK (İş = 12k) Tekniği",
    caption: "Kesirlerle (1/a + 1/b) uğraşmak yerine günlerin EKOK'unu toplam iş miktarı seçin; örneğin 4 ve 6 gün için işe 12k deyin!",
    visual: { type: "formula", badge: "KPSS-DGS • İşçi Problemleri", title: "Kesirsiz İşçi Problemi Formülü", formulas: [{ label: "1. Adım (Toplam İş)", expr: "İş = EKOK(t₁, t₂)" }, { label: "2. Adım (Günlük Güç)", expr: "Hız₁ = İş / t₁   |   Hız₂ = İş / t₂" }, { label: "3. Adım (Birlikte Süre)", expr: "t_birlikte = İş / (Hız₁ + Hız₂)" }, { label: "Örnek (4 ve 6 gün)", expr: "İş=12k → Hız=3k+2k=5k → t=12/5=2,4 gün" }], note: "Bu yöntemle tek bir kesir toplaması bile yapmadan sonuca ulaşırsın!", palette: "indigo" },
  },
  {
    authorKey: "teacher_kpss",
    areaName: "ALES Sayısal",
    targetGrade: "Hepsi (Tüm Sınıflar)",
    title: "Permütasyon (Sıralama) vs Kombinasyon (Seçme)",
    caption: "Sıra önemliyse (başkan-yardımcı seçimi, yan yana dizilme) Permütasyon; sıra önemsizse (3 kişilik ekip seçimi) Kombinasyon kullanılır!",
    visual: { type: "comparison", badge: "KPSS-ALES • Sayma", title: "Permütasyon vs Kombinasyon", leftTitle: "PERMÜTASYON P(n,r)", leftItems: ["SIRALAMA önemlidir", "Örn: Şifre oluşturma, yan yana dizilme", "Başkan + Yardımcı seçimi", "P(n,r) = n! / (n-r)!"], rightTitle: "KOMBINASYON C(n,r)", rightItems: ["Sadece SEÇME vardır (sıra yok)", "Örn: 5 kişiden 2 kişilik takım", "Alt küme, üçgen oluşturma", "C(n,r) = n! / [r!·(n-r)!]"], palette: "teal" },
  },
  {
    authorKey: "teacher_kpss",
    areaName: "KPSS Genel Kültür",
    targetGrade: "Hepsi (Tüm Sınıflar)",
    title: "Vatandaşlık & Anayasa: Yasama, Yürütme, Yargı",
    caption: "Yasama yetkisi TBMM'ye (600 milletvekili, 5 yıl), yürütme Cumhurbaşkanına, yargı yetkisi ise bağımsız ve tarafsız mahkemelere aittir.",
    visual: { type: "card", badge: "KPSS Vatandaşlık • 1982", title: "Türkiye'de Kuvvetler Ayrılığı", bullets: ["Yasama (TBMM): 600 milletvekili, kanun yapar/değiştirir", "Yürütme: Cumhurbaşkanı (5 yıllığına halk tarafından seçilir)", "Yargı: Bağımsız ve tarafsız mahkemeler (Anayasa Mahkemesi)", "Seçilme yaşı: 18 yaşını dolduran her Türk vatandaşı"], palette: "slate" },
  },
  {
    authorKey: "teacher_kpss",
    areaName: "ALES Eşit Ağırlık",
    targetGrade: "Hepsi (Tüm Sınıflar)",
    title: "Hız Problemlerinde Ortalama Hız Tuzağı",
    caption: "Bir yolu V₁ hızıyla gidip V₂ hızıyla dönen aracın ortalama hızı aritmetik ortalama (V₁+V₂)/2 DEĞİL, harmonik ortalama 2·V₁·V₂/(V₁+V₂)'dir!",
    visual: { type: "quote_tip", badge: "KPSS-ALES • Hız Tuzağı", bigStat: "2V₁V₂", statLabel: "Bölü (V₁ + V₂) = Gidiş-Dönüş Ortalama Hız", quote: "Aynı yolu 60 km/sa ile gidip 40 km/sa ile dönen aracın ortalama hızı 50 DEĞİL, 48 km/sa'dir! Daima Toplam Yol / Toplam Zaman formülünü kullan.", footer: "Sinan Acar • KPSS & DGS", palette: "rose" },
  },

  // 19. teacher_muzik (Dilara Şan - Müzik & Sanat)
  {
    authorKey: "teacher_muzik",
    areaName: "Sanat ve Müzik",
    targetGrade: "6. Sınıf",
    title: "Majör ve Minör Gam Farkı: Neşeli vs Hüzünlü Tını",
    caption: "Majör diziler parlak ve neşeli bir duygu uyandırırken, minör diziler daha içe dönük ve hüzünlü bir atmosfer yaratır.",
    visual: { type: "comparison", badge: "Müzik Teorisi • Gamlar", title: "Majör vs Minör Dizi", leftTitle: "MAJÖR DİZİ", leftItems: ["Aralık: T-T-Y-T-T-T-Y", "Parlak, enerjik ve neşeli tını", "Örn: Do Majör (arıza yok)", "Marş ve neşeli eserlerde yaygın"], rightTitle: "MİNÖR DİZİ", rightItems: ["Aralık: T-Y-T-T-Y-T-T", "Duygusal ve hüzünlü tını", "Örn: La Minör (arıza yok)", "Dramatik ve lirik eserlerde"], palette: "violet" },
  },
  {
    authorKey: "teacher_muzik",
    areaName: "5-8. Sınıf Müzik",
    targetGrade: "7. Sınıf",
    title: "Türk Müziğinde Makam Kavramı ve Seyir",
    caption: "Rast, Hicaz ve Hüseyni gibi Türk müziği makamları sadece ses dizisi değil, kendine özgü başlangıç-güçlü-karar (seyir) karakterine sahiptir.",
    visual: { type: "card", badge: "Müzik Kültürü • Makamlar", title: "Türk Müziğinin 4 Temel Makamı", bullets: ["Rast Makamı: Huzurlu ve dengeli, Sol perdesinde karar", "Hicaz Makamı: Karakteristik artık ikili aralığı, duygusal", "Nihavent Makamı: Batı minörüne yakın, akıcı melodik yapı", "Hüseyni Makamı: Anadolu türkülerinde en yaygın makam"], palette: "amber" },
  },
  {
    authorKey: "teacher_muzik",
    areaName: "Sanat ve Müzik",
    targetGrade: "5. Sınıf",
    title: "Enstrüman Aileleri: Yaylılar, Üflemeliler ve Vurmalılar",
    caption: "Senfoni orkestrasında keman-viyolonsel yaylıları; flüt-klarnet-trompet üflemelileri; timpani ve marimba ise vurmalıları oluşturur.",
    visual: { type: "card", badge: "Müzik • Orkestra", title: "Orkestranın 4 Ana Çalgı Grubu", bullets: ["Yaylı Çalgılar: Keman, Viyola, Çello (Viyolonsel), Kontrbas", "Tahta Üflemeliler: Yan Flüt, Obua, Klarnet, Fagot", "Bakır Üflemeliler: Trompet, Korno, Trombon, Tuba", "Vurmalı Çalgılar: Timpani, Zil, Ksilo-marimba, Davul"], palette: "teal" },
  },
  {
    authorKey: "teacher_muzik",
    areaName: "5-8. Sınıf Müzik",
    targetGrade: "8. Sınıf",
    title: "Diyafram Nefesiyle Ses Sağlığı ve Hitabet",
    caption: "Sadece şarkı söylerken değil, sunum yaparken veya sesli okurken de göğüs yerine diyafram nefesi kullanmak sesi yormaz ve diksiyonu güçlendirir.",
    visual: { type: "timeline", badge: "Ses Eğitimi • Nefes", title: "Doğru Diyafram Nefesi Egzersizi", steps: [{ stepTitle: "1. Dik Duruş", desc: "Omuzları kaldırmadan sırtını dik ve rahat tut" }, { stepTitle: "2. Karın Bölgesine Nefes Al", desc: "Elini karnına koy; nefes alırken omuzlar değil karın şişmeli" }, { stepTitle: "3. Kontrollü 'S' Sesiyle Ver", desc: "Nefesi kesintisiz ve eşit basınçla dışarı ver" }, { stepTitle: "4. Günlük 3 Dk Tekrar", desc: "Ses tellerini yormadan güçlü ve net konuşma kazan" }], palette: "sky" },
  },
  {
    authorKey: "teacher_muzik",
    areaName: "Sanat ve Müzik",
    targetGrade: "6. Sınıf",
    title: "Ses Aralıkları: Oktav ve Tam-Yarım Ses",
    caption: "Bir notadan kendisinin iki katı frekanstaki aynı isimli notaya (örneğin Do'dan ince Do'ya) kadar olan 8 seslik aralığa OKTAV denir.",
    visual: { type: "quote_tip", badge: "Müzik Teorisi • Akustik", bigStat: "8 Ses", statLabel: "Bir Oktav = Frekansın 2 Katına Çıkması", quote: "Do-Re-Mi-Fa-Sol-La-Si-Do dizisinde Mi-Fa ve Si-Do arası yarım ses, diğer tüm komşu notalar tam ses aralığındadır.", footer: "Dilara Şan • Müzik Öğretmeni", palette: "rose" },
  },

  // 20. teacher_ozelegitim (Nihal Kaya - Özel Eğitim)
  {
    authorKey: "teacher_ozelegitim",
    areaName: "Özel Eğitim Desteği",
    targetGrade: "1. Sınıf",
    title: "Fonolojik Farkındalık: Ses ve Hece Oyunları",
    caption: "Okumaya geçişte harfleri ezberlemekten önce kelimenin ilk sesini duyma, kafiyeli kelimeleri eşleştirme ve hece alkışlama oyunları çok etkilidir.",
    visual: { type: "card", badge: "Özel Eğitim • Okuma Hazırlığı", title: "Fonolojik Farkındalık İçin 4 Oyun", bullets: ["Alkışla Hece Sayma: 'Ke-le-bek' (3 alkış)", "İlk Ses Avı: 'M ile başlayan 3 eşya bulalım!'", "Kafiye Eşleştirme: 'Masa - Kasa', 'Elma - Alma'", "Ses Birleştirme: 'K - A - Ş' seslerini birleştirip söyleme"], palette: "emerald" },
  },
  {
    authorKey: "teacher_ozelegitim",
    areaName: "Özel Eğitim Desteği",
    targetGrade: "2. Sınıf",
    title: "Görsel Zaman Çizelgesi ile Evde Rutin Oluşturma",
    caption: "Ödev, oyun ve uyku saatlerini sözlü hatırlatmak yerine resimli/ikonlu bir masaüstü akış kartına koymak çocuğun kaygısını azaltır ve bağımsızlığını artırır.",
    visual: { type: "timeline", badge: "Özel Eğitim • Görsel Destek", title: "Çocuk Dostu Görsel Akşam Çizelgesi", steps: [{ stepTitle: "1. Okuldan Geliş & Dinlenme", desc: "Kıyafet değişimi ve 30 dk serbest oyun/dinlenme" }, { stepTitle: "2. Küçük Hedefli Ödev", desc: "Görsel kum saati eşliğinde 15-20 dk çalışma" }, { stepTitle: "3. Çanta Hazırlama", desc: "Ertesi günün ders programına göre resimli kontrol" }, { stepTitle: "4. Hikaye Saati & Uyku", desc: "Ekran kapalı, sakin kitap okuma ve uyku rutini" }], palette: "teal" },
  },
  {
    authorKey: "teacher_ozelegitim",
    areaName: "Erken Çocukluk Gelişimi",
    targetGrade: "1. Sınıf",
    title: "İnce Motor Becerileri Güçlendiren Eğlenceli Etkinlikler",
    caption: "Kalem tutma ve yazı yazma becerisini doğrudan yazı yazdırmak yerine oyun hamuru yoğurma, mandal takma ve boncuk dizme ile destekleyin!",
    visual: { type: "card", badge: "Erken Çocukluk • İnce Motor", title: "El Kaslarını Güçlendiren 4 Oyun", bullets: ["Oyun hamuruyla yuvarlama, sıkıştırma ve şekil verme", "Renkli mandalları karton kenarına takıp çıkarma", "Büyük boncukları ipe sırayla dizme", "Kalın üçgen boyalarla sınır içi boyama"], palette: "amber" },
  },
  {
    authorKey: "teacher_ozelegitim",
    areaName: "Özel Eğitim Desteği",
    targetGrade: "3. Sınıf",
    title: "Olumlu Pekiştirme: Davranışı Anında ve Somut Takdir Et",
    caption: "'Aferin' demek yerine 'Ödevini tamamlamak için 15 dakika dikkatle masada kalman harikaydı' demek çocuğun hangi davranışının değerli olduğunu netleştirir.",
    visual: { type: "comparison", badge: "Özel Eğitim • İletişim", title: "Genel Övgü vs Somut Takdir", leftTitle: "GENEL ÖVGÜ", leftItems: ["'Çok akıllısın!'", "'Aferin sana'", "Çocuk neyi doğru yaptığını anlamaz", "Hata yapmaktan korkabilir"], rightTitle: "SOMUT ÇABA TAKDİRİ", rightItems: ["'Satırı parmağınla çok güzel takip ettin'", "'Zor soruda pes etmeden tekrar denedin'", "Doğru davranışı pekiştirir", "Özgüven ve çaba kültürünü besler"], palette: "indigo" },
  },
  {
    authorKey: "teacher_ozelegitim",
    areaName: "Özel Eğitim Desteği",
    targetGrade: "4. Sınıf",
    title: "Disleksi Farkındalığı: Farklı Öğrenme Yolu",
    caption: "Disleksi öğrenme yeteneğiyle ilgili bir eksiklik değildir; beynin yazılı sembolleri ve sesleri farklı işlemesidir. Doğru çok duyulu destekle dislektik bireyler büyük başarılara imza atar.",
    visual: { type: "quote_tip", badge: "Özel Eğitim • Farkındalık", bigStat: "FARKLI", statLabel: "Eksiklik değil, farklı öğrenme yolu", quote: "Her çocuk aynı yoldan öğrenmez. Çocuğun öğrenme stiline uygun görsel ve dokunsal araçlar sunulduğunda potansiyeli parlar.", footer: "Nihal Kaya • Özel Eğitim Uzmanı", palette: "rose" },
  },
];

async function uploadWebp(sb, bucket, path, buffer) {
  const { error } = await sb.storage.from(bucket).upload(path, buffer, {
    contentType: "image/webp",
    upsert: true,
    cacheControl: "31536000",
  });
  if (error) {
    throw new Error(`Storage upload failed (${bucket}/${path}): ${error.message}`);
  }
  const { data } = sb.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}

async function renderVisualForPost(post, authorName, _idx) {
  const v = post.visual;
  if (v.type === "formula") {
    return renderFormulaWebp({ ...v, footer: authorName });
  }
  if (v.type === "comparison") {
    return renderComparisonWebp({ ...v, footer: authorName });
  }
  if (v.type === "timeline") {
    return renderTimelineWebp({ ...v, footer: authorName });
  }
  if (v.type === "quote_tip") {
    return renderQuoteTipWebp({ ...v, footer: v.footer ?? authorName });
  }
  if (v.type === "solved_example") {
    return renderSolvedExampleWebp({ ...v, footer: authorName });
  }
  if (v.type === "diagram") {
    return renderDiagramWebp({ ...v, footer: authorName });
  }
  return renderCardWebp({ ...v, footer: authorName });
}

async function main() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.");
  }

  const sb = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  console.log(`Connected to ${supabaseUrl}. Preparing ${TEACHER_POSTS.length} teacher posts & visuals...`);

  const { data: areas } = await sb.from("education_areas").select("id, area_name");
  const areaByName = new Map((areas ?? []).map((a) => [a.area_name, a.id]));
  const fallbackAreaId = areas?.[0]?.id ?? null;

  const emails = Object.values(TEACHER_EMAILS);
  const { data: teacherRows, error: tErr } = await sb
    .from("users")
    .select("id, email, full_name, city, district")
    .in("email", emails);
  if (tErr) throw tErr;

  const teacherByKey = new Map();
  for (const [key, email] of Object.entries(TEACHER_EMAILS)) {
    const row = (teacherRows ?? []).find((r) => r.email?.toLowerCase() === email.toLowerCase());
    if (row) teacherByKey.set(key, row);
  }

  let created = 0;
  let updated = 0;

  for (let i = 0; i < TEACHER_POSTS.length; i++) {
    const post = TEACHER_POSTS[i];
    const teacher = teacherByKey.get(post.authorKey);
    if (!teacher) {
      console.warn(`Teacher not found for key ${post.authorKey}, skipping.`);
      continue;
    }

    const webpBuf = await renderVisualForPost(post, teacher.full_name, i);
    const storagePath = `community/teacher-pack/${String(i + 1).padStart(3, "0")}-${slugifyPath(post.title)}.webp`;
    const mediaUrl = await uploadWebp(sb, "social-media", storagePath, webpBuf);

    const { data: existing } = await sb
      .from("social_posts")
      .select("id")
      .eq("author_id", teacher.id)
      .eq("title", post.title)
      .maybeSingle();

    if (existing) {
      await sb
        .from("social_posts")
        .update({
          media_url: mediaUrl,
          media_type: "image",
          is_reel: false,
        })
        .eq("id", existing.id);
      updated++;
      continue;
    }

    const areaId = areaByName.get(post.areaName) ?? fallbackAreaId;
    const { error: insErr } = await sb.from("social_posts").insert({
      author_id: teacher.id,
      area_id: areaId,
      title: post.title,
      caption: post.caption,
      media_url: mediaUrl,
      media_type: "image",
      is_reel: false,
      post_type: "micro",
      target_grade: post.targetGrade,
      city: teacher.city,
      district: teacher.district,
      is_discoverable: true,
      followers_only: false,
      target_audience: "all",
      created_at: hoursAgo(1 + i * 2),
    });

    if (insErr) {
      console.error(`Failed inserting "${post.title}":`, insErr.message);
      continue;
    }
    created++;

    if ((i + 1) % 20 === 0) {
      console.log(`Progress: ${i + 1}/${TEACHER_POSTS.length} visuals uploaded & posts processed...`);
    }
  }

  console.log(`DONE! Created: ${created}, Updated: ${updated} (Total processed: ${created + updated}/${TEACHER_POSTS.length}).`);
}

main().catch((err) => {
  console.error("Seed 100 teacher posts failed:", err);
  process.exit(1);
});
