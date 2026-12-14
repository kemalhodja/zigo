/* global console, process */

/**
 * seed-realistic-community.mjs
 *
 * Idempotent seed script that:
 * 1. Converts editorial photos + generates bespoke educational infographic cards
 *    and crisp user avatars (WebP via sharp), uploading them to Supabase Storage
 *    (`social-media` and `avatars` public buckets).
 * 2. Creates/updates 40 realistic Turkish education accounts across all roles
 *    (teacher, student, parent, platform with kurs/egitim_kurumu/egitim_platformu/yayinevi).
 * 3. Creates/updates 52 curriculum-aligned posts (with real `media_url` on every post),
 *    follows, likes, and approved comments.
 */

import { existsSync, readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

const root = process.cwd();
const ARTIFACT_DIR =
  "C:\\Users\\VICTUS\\.gemini\\antigravity\\brain\\73a8af34-6d91-4364-9227-6486a9b6a5f4";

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

const PASSWORD =
  process.env.ZIGO_SEED_USER_PASSWORD?.trim() ||
  `ZigoSeed!${randomBytes(12).toString("hex")}`;

function daysAgo(days, hour = 14) {
  const d = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  d.setHours(hour, Math.floor(Math.random() * 50), 0, 0);
  return d.toISOString();
}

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

const PALETTES = {
  indigo: { bg1: "#1e1b4b", bg2: "#4338ca", accent: "#a5b4fc", pill: "#312e81", card: "#ffffff" },
  emerald: { bg1: "#064e3b", bg2: "#059669", accent: "#6ee7b7", pill: "#065f46", card: "#ffffff" },
  amber: { bg1: "#78350f", bg2: "#d97706", accent: "#fcd34d", pill: "#92400e", card: "#ffffff" },
  sky: { bg1: "#0c4a6e", bg2: "#0284c7", accent: "#7dd3fc", pill: "#075985", card: "#ffffff" },
  rose: { bg1: "#881337", bg2: "#e11d48", accent: "#fda4af", pill: "#9f1239", card: "#ffffff" },
  violet: { bg1: "#4c1d95", bg2: "#7c3aed", accent: "#c4b5fd", pill: "#5b21b6", card: "#ffffff" },
  slate: { bg1: "#0f172a", bg2: "#334155", accent: "#94a3b8", pill: "#1e293b", card: "#ffffff" },
  teal: { bg1: "#134e4a", bg2: "#0d9488", accent: "#5eead4", pill: "#115e59", card: "#ffffff" },
};

async function renderInfographicWebp({ badge, title, bullets, footer, paletteName = "indigo" }) {
  const p = PALETTES[paletteName] ?? PALETTES.indigo;
  const titleLines = wrapText(title, 26).slice(0, 3);
  const bulletBlocks = (bullets ?? []).slice(0, 4).map((b) => wrapText(b, 42).slice(0, 2));

  let y = 260;
  const titleSvg = titleLines
    .map((line) => {
      const el = `<text x="110" y="${y}" font-family="Segoe UI, Arial, sans-serif" font-size="48" font-weight="800" fill="#ffffff">${escapeXml(line)}</text>`;
      y += 62;
      return el;
    })
    .join("\n");

  let cardY = y + 32;
  const cardHeight = 960 - cardY - 90;
  let by = cardY + 64;
  const bulletsSvg = bulletBlocks
    .map((lines, idx) => {
      const circleY = by - 12;
      const numEl = `<circle cx="158" cy="${circleY}" r="20" fill="${p.bg2}"/><text x="158" y="${circleY + 7}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="800" fill="#ffffff">${idx + 1}</text>`;
      const textEls = lines
        .map((line, lIdx) => {
          const el = `<text x="198" y="${by + lIdx * 36}" font-family="Segoe UI, Arial, sans-serif" font-size="27" font-weight="600" fill="#0f172a">${escapeXml(line)}</text>`;
          return el;
        })
        .join("\n");
      by += Math.max(1, lines.length) * 36 + 34;
      return `${numEl}\n${textEls}`;
    })
    .join("\n");

  const svg = `
  <svg width="1080" height="1080" viewBox="0 0 1080 1080" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${p.bg1}"/>
        <stop offset="100%" stop-color="${p.bg2}"/>
      </linearGradient>
    </defs>
    <rect width="1080" height="1080" fill="url(#g)"/>
    <circle cx="960" cy="140" r="220" fill="#ffffff" opacity="0.06"/>
    <circle cx="120" cy="960" r="180" fill="#ffffff" opacity="0.06"/>
    <rect x="110" y="110" width="420" height="54" rx="27" fill="${p.pill}" stroke="${p.accent}" stroke-opacity="0.45" stroke-width="2"/>
    <text x="140" y="145" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="700" fill="${p.accent}" letter-spacing="1">${escapeXml(badge.toUpperCase())}</text>
    ${titleSvg}
    <rect x="96" y="${cardY}" width="888" height="${cardHeight}" rx="34" fill="${p.card}" opacity="0.98"/>
    ${bulletsSvg}
    <text x="110" y="1018" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="700" fill="${p.accent}">ZIGO EĞİTİM TOPLULUĞU • ${escapeXml(footer)}</text>
  </svg>`;

  return sharp(Buffer.from(svg)).webp({ quality: 86 }).toBuffer();
}

async function renderComparisonWebp({ badge, title, leftTitle, leftItems, rightTitle, rightItems, footer, paletteName = "indigo" }) {
  const p = PALETTES[paletteName] ?? PALETTES.indigo;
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
    const itemEls = (items ?? []).slice(0, 4).map((it) => {
      const lines = wrapText(it, 20).slice(0, 2);
      const t = lines
        .map((ln, i) => `<text x="${x + 30}" y="${iy + i * 32}" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="600" fill="#1e293b">${escapeXml(ln)}</text>`)
        .join("\n");
      iy += Math.max(1, lines.length) * 32 + 28;
      return `<circle cx="${x + 16}" cy="${iy - Math.max(1, lines.length) * 32 - 36}" r="5" fill="${hdrColor}"/>\n${t}`;
    }).join("\n");
    return `
      <rect x="${x}" y="${topY}" width="424" height="${colH}" rx="28" fill="#ffffff" opacity="0.98"/>
      <rect x="${x}" y="${topY}" width="424" height="76" rx="28" fill="${hdrColor}"/>
      <rect x="${x}" y="${topY + 48}" width="424" height="28" fill="${hdrColor}"/>
      <text x="${x + 212}" y="${topY + 48}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="800" fill="#ffffff">${escapeXml(colTitle)}</text>
      ${itemEls}
    `;
  };

  const svg = `
  <svg width="1080" height="1080" viewBox="0 0 1080 1080" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="cg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${p.bg1}"/>
        <stop offset="100%" stop-color="${p.bg2}"/>
      </linearGradient>
    </defs>
    <rect width="1080" height="1080" fill="url(#cg)"/>
    <rect x="96" y="102" width="440" height="50" rx="25" fill="${p.pill}" stroke="${p.accent}" stroke-opacity="0.45" stroke-width="2"/>
    <text x="124" y="135" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="${p.accent}">${escapeXml(badge.toUpperCase())}</text>
    ${titleSvg}
    ${renderCol(96, p.bg2, leftTitle, leftItems)}
    ${renderCol(560, "#0f172a", rightTitle, rightItems)}
    <circle cx="540" cy="${topY + 38}" r="28" fill="#fbbf24" stroke="#ffffff" stroke-width="4"/>
    <text x="540" y="${topY + 47}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="900" fill="#0f172a">VS</text>
    <text x="96" y="1016" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="700" fill="${p.accent}">ZIGO KARŞILAŞTIRMA KARTI • ${escapeXml(footer)}</text>
  </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 86 }).toBuffer();
}

async function renderFormulaWebp({ badge, title, formulas, note, footer, paletteName = "slate" }) {
  const p = PALETTES[paletteName] ?? PALETTES.slate;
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
  const formulaBoxes = (formulas ?? []).slice(0, 4).map((f) => {
    const box = `
      <rect x="96" y="${boxY}" width="888" height="122" rx="22" fill="#0f172a" fill-opacity="0.55" stroke="${p.accent}" stroke-opacity="0.45" stroke-width="2"/>
      <text x="132" y="${boxY + 44}" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="700" fill="${p.accent}">${escapeXml(f.label)}</text>
      <text x="132" y="${boxY + 92}" font-family="Consolas, Courier New, monospace" font-size="34" font-weight="800" fill="#ffffff">${escapeXml(f.expr)}</text>
    `;
    boxY += 140;
    return box;
  }).join("\n");

  const svg = `
  <svg width="1080" height="1080" viewBox="0 0 1080 1080" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="fg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#090d16"/>
        <stop offset="100%" stop-color="${p.bg2}"/>
      </linearGradient>
    </defs>
    <rect width="1080" height="1080" fill="url(#fg)"/>
    <rect x="96" y="102" width="440" height="50" rx="25" fill="#1e293b" stroke="${p.accent}" stroke-opacity="0.5" stroke-width="2"/>
    <text x="124" y="135" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="${p.accent}">${escapeXml(badge.toUpperCase())}</text>
    ${titleSvg}
    ${formulaBoxes}
    <rect x="96" y="${boxY + 8}" width="888" height="72" rx="18" fill="#ffffff" fill-opacity="0.12"/>
    <text x="126" y="${boxY + 52}" font-family="Segoe UI, Arial, sans-serif" font-size="23" font-weight="600" fill="#f8fafc">💡 ${escapeXml(note ?? "Formülü ezberleme, birim analizinden türet!")}</text>
    <text x="96" y="1018" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="700" fill="${p.accent}">ZIGO FORMÜL KARTI • ${escapeXml(footer)}</text>
  </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 86 }).toBuffer();
}

async function renderTimelineWebp({ badge, title, steps, footer, paletteName = "teal" }) {
  const p = PALETTES[paletteName] ?? PALETTES.teal;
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
  const stepEls = (steps ?? []).slice(0, 4).map((st, idx) => {
    const descLines = wrapText(st.desc, 42).slice(0, 2);
    const lineConn = idx < 3 ? `<line x1="168" y1="${sy + 18}" x2="168" y2="${sy + 126}" stroke="${p.accent}" stroke-width="4" stroke-dasharray="6,6"/>` : "";
    const node = `
      ${lineConn}
      <circle cx="168" cy="${sy - 4}" r="24" fill="${p.bg2}"/>
      <text x="168" y="${sy + 4}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="800" fill="#ffffff">${idx + 1}</text>
      <text x="216" y="${sy - 10}" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="800" fill="${p.bg1}">${escapeXml(st.stepTitle)}</text>
      ${descLines.map((ln, li) => `<text x="216" y="${sy + 26 + li * 30}" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="500" fill="#334155">${escapeXml(ln)}</text>`).join("\n")}
    `;
    sy += 136;
    return node;
  }).join("\n");

  const svg = `
  <svg width="1080" height="1080" viewBox="0 0 1080 1080" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="tg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${p.bg1}"/>
        <stop offset="100%" stop-color="${p.bg2}"/>
      </linearGradient>
    </defs>
    <rect width="1080" height="1080" fill="url(#tg)"/>
    <rect x="96" y="102" width="440" height="50" rx="25" fill="${p.pill}" stroke="${p.accent}" stroke-opacity="0.45" stroke-width="2"/>
    <text x="124" y="135" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="${p.accent}">${escapeXml(badge.toUpperCase())}</text>
    ${titleSvg}
    <rect x="96" y="${cardY}" width="888" height="${cardH}" rx="32" fill="#f8fafc"/>
    ${stepEls}
    <text x="96" y="1018" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="700" fill="${p.accent}">ZIGO YOL HARİTASI • ${escapeXml(footer)}</text>
  </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 86 }).toBuffer();
}

async function renderQuoteTipWebp({ badge, bigStat, statLabel, quote, footer, paletteName = "rose" }) {
  const p = PALETTES[paletteName] ?? PALETTES.rose;
  const quoteLines = wrapText(quote, 28).slice(0, 5);
  let qy = 520;
  const quoteSvg = quoteLines
    .map((ln) => {
      const el = `<text x="110" y="${qy}" font-family="Segoe UI, Arial, sans-serif" font-size="40" font-weight="700" fill="#0f172a">${escapeXml(ln)}</text>`;
      qy += 54;
      return el;
    })
    .join("\n");

  const svg = `
  <svg width="1080" height="1080" viewBox="0 0 1080 1080" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="qg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${p.bg1}"/>
        <stop offset="100%" stop-color="${p.bg2}"/>
      </linearGradient>
    </defs>
    <rect width="1080" height="1080" fill="#f8fafc"/>
    <rect x="0" y="0" width="1080" height="390" fill="url(#qg)"/>
    <rect x="110" y="74" width="440" height="48" rx="24" fill="${p.pill}" stroke="${p.accent}" stroke-opacity="0.5" stroke-width="2"/>
    <text x="138" y="105" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="${p.accent}">${escapeXml(badge.toUpperCase())}</text>
    <text x="110" y="255" font-family="Segoe UI, Arial, sans-serif" font-size="112" font-weight="900" fill="#ffffff">${escapeXml(bigStat)}</text>
    <text x="110" y="325" font-family="Segoe UI, Arial, sans-serif" font-size="32" font-weight="700" fill="${p.accent}">${escapeXml(statLabel)}</text>
    <rect x="110" y="438" width="84" height="8" rx="4" fill="${p.bg2}"/>
    ${quoteSvg}
    <rect x="110" y="900" width="860" height="2" fill="#e2e8f0"/>
    <text x="110" y="960" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="800" fill="${p.bg2}">${escapeXml(footer)}</text>
    <text x="970" y="960" text-anchor="end" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="700" fill="#64748b">ZIGO • MİKRO REHBER</text>
  </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 86 }).toBuffer();
}

async function renderAvatarWebp(fullName, role) {
  const parts = String(fullName).trim().split(/\s+/);
  const initials =
    parts.length >= 2
      ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
      : parts[0].slice(0, 2).toUpperCase();

  const roleColors = {
    teacher: ["#312e81", "#6366f1"],
    education_institution: ["#064e3b", "#10b981"],
    education_platform: ["#0c4a6e", "#0ea5e9"],
    publisher: ["#78350f", "#f59e0b"],
    student: ["#4c1d95", "#8b5cf6"],
    parent: ["#881337", "#f43f5e"],
  };
  const [c1, c2] = roleColors[role] ?? ["#1e293b", "#475569"];
  const svg = `
  <svg width="256" height="256" viewBox="0 0 256 256" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="ag" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${c1}"/>
        <stop offset="100%" stop-color="${c2}"/>
      </linearGradient>
    </defs>
    <rect width="256" height="256" rx="128" fill="url(#ag)"/>
    <circle cx="128" cy="128" r="116" fill="none" stroke="#ffffff" stroke-opacity="0.22" stroke-width="4"/>
    <text x="128" y="148" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="88" font-weight="800" fill="#ffffff">${escapeXml(initials)}</text>
  </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 88 }).toBuffer();
}

async function renderDiagramWebp({ badge, title, diagramType, captionLine, subPoints, footer, paletteName = "indigo" }) {
  const p = PALETTES[paletteName] ?? PALETTES.indigo;
  const titleLines = wrapText(title, 28).slice(0, 2);
  let y = 218;
  const titleSvg = titleLines
    .map((line) => {
      const el = `<text x="96" y="${y}" font-family="Segoe UI, Arial, sans-serif" font-size="42" font-weight="800" fill="#ffffff">${escapeXml(line)}</text>`;
      y += 52;
      return el;
    })
    .join("\n");

  const boxY = y + 20;
  let diagramSvg = "";
  if (diagramType === "triangle") {
    diagramSvg = `
      <polygon points="220,560 220,340 520,560" fill="${p.bg2}" fill-opacity="0.14" stroke="${p.bg2}" stroke-width="6" stroke-linejoin="round"/>
      <rect x="220" y="530" width="30" height="30" fill="none" stroke="${p.bg2}" stroke-width="4"/>
      <text x="176" y="460" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="800" fill="${p.bg1}">3k</text>
      <text x="360" y="600" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="800" fill="${p.bg1}">4k</text>
      <text x="395" y="425" font-family="Segoe UI, Arial, sans-serif" font-size="30" font-weight="900" fill="#e11d48">5k (Hipotenüs)</text>
    `;
  } else if (diagramType === "parabola") {
    diagramSvg = `
      <line x1="180" y1="480" x2="540" y2="480" stroke="#64748b" stroke-width="3"/>
      <line x1="360" y1="330" x2="360" y2="600" stroke="#64748b" stroke-width="3"/>
      <path d="M 230 350 Q 360 610 490 350" fill="none" stroke="${p.bg2}" stroke-width="7" stroke-linecap="round"/>
      <circle cx="360" cy="480" r="8" fill="#e11d48"/>
      <text x="520" y="468" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="700" fill="#475569">x</text>
      <text x="372" y="346" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="700" fill="#475569">y</text>
      <text x="374" y="520" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="800" fill="#e11d48">Tepe Noktası T(r,k)</text>
    `;
  } else if (diagramType === "velocity_graph") {
    diagramSvg = `
      <line x1="180" y1="560" x2="540" y2="560" stroke="#334155" stroke-width="4"/>
      <line x1="180" y1="340" x2="180" y2="560" stroke="#334155" stroke-width="4"/>
      <polygon points="180,560 180,410 490,360 490,560" fill="${p.bg2}" fill-opacity="0.18"/>
      <line x1="180" y1="410" x2="490" y2="360" stroke="${p.bg2}" stroke-width="6" stroke-linecap="round"/>
      <text x="148" y="355" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="800" fill="#0f172a">v</text>
      <text x="525" y="585" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="800" fill="#0f172a">t</text>
      <text x="335" y="495" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="800" fill="${p.bg1}">Alan = Δx (Yol)</text>
      <text x="335" y="365" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="800" fill="#e11d48">Eğim = a (İvme)</text>
    `;
  } else if (diagramType === "dna") {
    diagramSvg = `
      <path d="M 210 350 C 290 350, 290 450, 210 450 C 130 450, 130 550, 210 550" fill="none" stroke="${p.bg2}" stroke-width="7"/>
      <path d="M 410 350 C 330 350, 330 450, 410 450 C 490 450, 490 550, 410 550" fill="none" stroke="#0d9488" stroke-width="7"/>
      <line x1="210" y1="365" x2="410" y2="365" stroke="#f59e0b" stroke-width="6"/>
      <line x1="255" y1="405" x2="365" y2="405" stroke="#e11d48" stroke-width="6"/>
      <line x1="210" y1="450" x2="410" y2="450" stroke="#f59e0b" stroke-width="6"/>
      <line x1="165" y1="500" x2="455" y2="500" stroke="#6366f1" stroke-width="6"/>
      <text x="310" y="395" text-anchor="middle" font-family="Consolas, monospace" font-size="22" font-weight="800" fill="#0f172a">A — T</text>
      <text x="310" y="490" text-anchor="middle" font-family="Consolas, monospace" font-size="22" font-weight="800" fill="#0f172a">G ≡ C</text>
    `;
  } else if (diagramType === "atom") {
    diagramSvg = `
      <circle cx="340" cy="460" r="28" fill="#e11d48"/>
      <text x="340" y="468" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="800" fill="#ffffff">p⁺ n⁰</text>
      <ellipse cx="340" cy="460" rx="140" ry="52" transform="rotate(25 340 460)" fill="none" stroke="${p.bg2}" stroke-width="4"/>
      <ellipse cx="340" cy="460" rx="140" ry="52" transform="rotate(-35 340 460)" fill="none" stroke="#0284c7" stroke-width="4"/>
      <ellipse cx="340" cy="460" rx="140" ry="52" transform="rotate(85 340 460)" fill="none" stroke="#0d9488" stroke-width="4"/>
      <circle cx="465" cy="515" r="11" fill="#f59e0b"/>
      <circle cx="230" cy="390" r="11" fill="#f59e0b"/>
      <circle cx="340" cy="320" r="11" fill="#f59e0b"/>
    `;
  } else if (diagramType === "pressure") {
    diagramSvg = `
      <rect x="200" y="485" width="280" height="58" rx="10" fill="#94a3b8"/>
      <rect x="275" y="410" width="130" height="75" rx="12" fill="${p.bg2}"/>
      <line x1="340" y1="325" x2="340" y2="396" stroke="#e11d48" stroke-width="8" stroke-linecap="round"/>
      <polygon points="340,406 324,382 356,382" fill="#e11d48"/>
      <text x="370" y="365" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="900" fill="#e11d48">F (Kuvvet)</text>
      <text x="340" y="456" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="800" fill="#ffffff">P = F / S</text>
      <text x="340" y="576" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="700" fill="#334155">Yüzey Alanı (S) azalırsa Basınç (P) artar</text>
    `;
  } else if (diagramType === "cell") {
    diagramSvg = `
      <rect x="195" y="345" width="290" height="225" rx="46" fill="#dcfce7" stroke="#059669" stroke-width="8"/>
      <circle cx="310" cy="445" r="48" fill="#6366f1" fill-opacity="0.85"/>
      <text x="310" y="453" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="800" fill="#ffffff">Çekirdek</text>
      <ellipse cx="420" cy="405" rx="34" ry="18" fill="#059669"/>
      <ellipse cx="410" cy="505" rx="32" ry="16" fill="#f59e0b"/>
      <text x="415" y="550" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="700" fill="#065f46">Kloroplast &amp; Mitokondri</text>
    `;
  } else if (diagramType === "unit_circle") {
    diagramSvg = `
      <line x1="170" y1="455" x2="510" y2="455" stroke="#64748b" stroke-width="3"/>
      <line x1="340" y1="305" x2="340" y2="605" stroke="#64748b" stroke-width="3"/>
      <circle cx="340" cy="455" r="115" fill="${p.bg2}" fill-opacity="0.08" stroke="${p.bg2}" stroke-width="5"/>
      <line x1="340" y1="455" x2="421" y2="374" stroke="#e11d48" stroke-width="5"/>
      <line x1="421" y1="374" x2="421" y2="455" stroke="#0d9488" stroke-width="4" stroke-dasharray="5,4"/>
      <circle cx="421" cy="374" r="7" fill="#e11d48"/>
      <text x="432" y="366" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="800" fill="#e11d48">(cos θ, sin θ)</text>
      <text x="380" y="482" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="800" fill="${p.bg1}">cos θ</text>
      <text x="432" y="422" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="800" fill="#0d9488">sin θ</text>
      <text x="340" y="330" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="700" fill="#475569">r = 1 Birim Çember</text>
    `;
  } else if (diagramType === "venn") {
    diagramSvg = `
      <rect x="175" y="330" width="330" height="240" rx="22" fill="#f8fafc" stroke="#94a3b8" stroke-width="4"/>
      <circle cx="290" cy="450" r="88" fill="#6366f1" fill-opacity="0.22" stroke="#4f46e5" stroke-width="5"/>
      <circle cx="390" cy="450" r="88" fill="#10b981" fill-opacity="0.22" stroke="#059669" stroke-width="5"/>
      <text x="235" y="455" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="900" fill="#312e81">A</text>
      <text x="435" y="455" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="900" fill="#064e3b">B</text>
      <text x="340" y="455" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="900" fill="#0f172a">A∩B</text>
      <text x="478" y="360" text-anchor="end" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="800" fill="#475569">E (Evrensel)</text>
    `;
  } else if (diagramType === "circuit") {
    diagramSvg = `
      <rect x="200" y="355" width="280" height="190" rx="14" fill="none" stroke="#334155" stroke-width="5"/>
      <rect x="290" y="336" width="100" height="38" rx="8" fill="${p.bg2}"/>
      <text x="340" y="362" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="800" fill="#ffffff">R₁  +  R₂</text>
      <rect x="305" y="525" width="70" height="40" rx="8" fill="#e11d48"/>
      <text x="340" y="552" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="800" fill="#ffffff">V (Pil)</text>
      <text x="180" y="455" text-anchor="end" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="800" fill="#0284c7">I ↑</text>
      <text x="340" y="455" text-anchor="middle" font-family="Consolas, monospace" font-size="30" font-weight="900" fill="${p.bg1}">V = I · R</text>
    `;
  } else if (diagramType === "ph_scale") {
    diagramSvg = `
      <defs>
        <linearGradient id="phg" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#ef4444"/>
          <stop offset="48%" stop-color="#eab308"/>
          <stop offset="52%" stop-color="#22c55e"/>
          <stop offset="100%" stop-color="#3b82f6"/>
        </linearGradient>
      </defs>
      <rect x="175" y="420" width="330" height="44" rx="22" fill="url(#phg)"/>
      <line x1="340" y1="395" x2="340" y2="488" stroke="#0f172a" stroke-width="5"/>
      <text x="180" y="505" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="800" fill="#dc2626">0 (Asit • H⁺)</text>
      <text x="340" y="382" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="900" fill="#16a34a">7 (Nötr)</text>
      <text x="500" y="505" text-anchor="end" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="800" fill="#2563eb">14 (Baz • OH⁻)</text>
    `;
  } else if (diagramType === "earth_layers") {
    diagramSvg = `
      <circle cx="340" cy="455" r="126" fill="#0ea5e9" fill-opacity="0.18" stroke="#0284c7" stroke-width="5"/>
      <circle cx="340" cy="455" r="96" fill="#f97316" fill-opacity="0.75"/>
      <circle cx="340" cy="455" r="56" fill="#facc15"/>
      <circle cx="340" cy="455" r="24" fill="#ef4444"/>
      <text x="340" y="462" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="900" fill="#ffffff">Çekirdek</text>
      <text x="340" y="380" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="800" fill="#ffffff">Manto</text>
      <text x="340" y="316" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="800" fill="#0369a1">Yer Kabuğu (Litosfer)</text>
    `;
  } else if (diagramType === "sentence_tree") {
    diagramSvg = `
      <rect x="260" y="335" width="160" height="52" rx="14" fill="${p.bg2}"/>
      <text x="340" y="368" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="800" fill="#ffffff">YÜKLEM</text>
      <line x1="340" y1="387" x2="225" y2="465" stroke="#64748b" stroke-width="4"/>
      <line x1="340" y1="387" x2="340" y2="465" stroke="#64748b" stroke-width="4"/>
      <line x1="340" y1="387" x2="455" y2="465" stroke="#64748b" stroke-width="4"/>
      <rect x="165" y="465" width="120" height="50" rx="12" fill="#e0e7ff" stroke="#4f46e5" stroke-width="3"/>
      <text x="225" y="497" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="800" fill="#312e81">Özne</text>
      <rect x="295" y="465" width="90" height="50" rx="12" fill="#dcfce7" stroke="#059669" stroke-width="3"/>
      <text x="340" y="497" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="800" fill="#064e3b">Nesne</text>
      <rect x="395" y="465" width="125" height="50" rx="12" fill="#fef3c7" stroke="#d97706" stroke-width="3"/>
      <text x="457" y="497" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="800" fill="#78350f">Tümleç</text>
    `;
  } else if (diagramType === "tense_line") {
    diagramSvg = `
      <line x1="175" y1="455" x2="505" y2="455" stroke="${p.bg2}" stroke-width="6" stroke-linecap="round"/>
      <circle cx="220" cy="455" r="14" fill="#e11d48"/>
      <circle cx="340" cy="455" r="16" fill="#059669"/>
      <circle cx="460" cy="455" r="14" fill="#0284c7"/>
      <text x="220" y="422" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="800" fill="#e11d48">PAST (V2)</text>
      <text x="340" y="422" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="800" fill="#059669">NOW (V1)</text>
      <text x="460" y="422" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="800" fill="#0284c7">FUTURE</text>
      <path d="M 220 475 Q 280 535 340 475" fill="none" stroke="#7c3aed" stroke-width="4" stroke-dasharray="5,4"/>
      <text x="280" y="542" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="800" fill="#7c3aed">Present Perfect (have V3)</text>
    `;
  } else if (diagramType === "music_staff") {
    diagramSvg = `
      <line x1="175" y1="385" x2="505" y2="385" stroke="#334155" stroke-width="3"/>
      <line x1="175" y1="415" x2="505" y2="415" stroke="#334155" stroke-width="3"/>
      <line x1="175" y1="445" x2="505" y2="445" stroke="#334155" stroke-width="3"/>
      <line x1="175" y1="475" x2="505" y2="475" stroke="#334155" stroke-width="3"/>
      <line x1="175" y1="505" x2="505" y2="505" stroke="#334155" stroke-width="3"/>
      <circle cx="245" cy="475" r="14" fill="${p.bg2}"/>
      <line x1="258" y1="475" x2="258" y2="395" stroke="${p.bg2}" stroke-width="5"/>
      <circle cx="330" cy="445" r="14" fill="#e11d48"/>
      <line x1="343" y1="445" x2="343" y2="365" stroke="#e11d48" stroke-width="5"/>
      <circle cx="415" cy="415" r="14" fill="#059669"/>
      <line x1="428" y1="415" x2="428" y2="335" stroke="#059669" stroke-width="5"/>
      <text x="198" y="460" font-family="Segoe UI, Arial, sans-serif" font-size="44" font-weight="900" fill="${p.bg1}">4/4</text>
    `;
  } else {
    diagramSvg = `
      <circle cx="340" cy="455" r="105" fill="none" stroke="#e2e8f0" stroke-width="18"/>
      <circle cx="340" cy="455" r="105" fill="none" stroke="${p.bg2}" stroke-width="18" stroke-dasharray="495 165" stroke-linecap="round"/>
      <text x="340" y="468" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="44" font-weight="900" fill="${p.bg1}">25:00</text>
      <text x="340" y="505" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="#64748b">ODAK SÜRESİ</text>
    `;
  }

  let py = boxY + 90;
  const pointsSvg = (subPoints ?? []).slice(0, 3).map((pt) => {
    const lines = wrapText(pt, 22).slice(0, 2);
    const el = lines.map((ln, i) => `<text x="590" y="${py + i * 32}" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="700" fill="#0f172a">${escapeXml(ln)}</text>`).join("\n");
    py += Math.max(1, lines.length) * 32 + 34;
    return `<circle cx="570" cy="${py - Math.max(1, lines.length) * 32 - 42}" r="6" fill="${p.bg2}"/>\n${el}`;
  }).join("\n");

  const svg = `
  <svg width="1080" height="1080" viewBox="0 0 1080 1080" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="dg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${p.bg1}"/>
        <stop offset="100%" stop-color="${p.bg2}"/>
      </linearGradient>
    </defs>
    <rect width="1080" height="1080" fill="url(#dg)"/>
    <rect x="96" y="96" width="440" height="50" rx="25" fill="${p.pill}" stroke="${p.accent}" stroke-opacity="0.45" stroke-width="2"/>
    <text x="124" y="129" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="${p.accent}">${escapeXml(badge.toUpperCase())}</text>
    ${titleSvg}
    <rect x="96" y="${boxY}" width="888" height="${950 - boxY - 64}" rx="32" fill="#ffffff"/>
    ${diagramSvg}
    <line x1="548" y1="${boxY + 50}" x2="548" y2="${950 - 110}" stroke="#e2e8f0" stroke-width="3"/>
    ${pointsSvg}
    <rect x="126" y="${950 - 148}" width="828" height="56" rx="16" fill="#f1f5f9"/>
    <text x="540" y="${950 - 112}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="700" fill="${p.bg1}">${escapeXml(captionLine)}</text>
    <text x="96" y="1018" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="700" fill="${p.accent}">ZIGO GÖRSEL DİYAGRAM • ${escapeXml(footer)}</text>
  </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 86 }).toBuffer();
}

const PHOTO_SOURCES = {
  math_desk: join(ARTIFACT_DIR, "math_desk_1797198935972.jpg"),
  science_lab: join(ARTIFACT_DIR, "science_lab_1797198931352.jpg"),
  coding_stem: join(ARTIFACT_DIR, "coding_stem_1797198937227.jpg"),
  books_study: join(ARTIFACT_DIR, "books_study_1797198937937.jpg"),
  reading_corner: join(ARTIFACT_DIR, "reading_corner_1797198980702.jpg"),
  classroom_graphs: join(ARTIFACT_DIR, "classroom_graphs_jpg_1797198983686.jpg"),
  physics_optics: join(ARTIFACT_DIR, "physics_optics_1797201281983.jpg"),
  chemistry_lab: join(ARTIFACT_DIR, "chemistry_lab_1797201253239.jpg"),
  geometry_solids: join(ARTIFACT_DIR, "geometry_solids_1797201253399.jpg"),
  biology_microscope: join(ARTIFACT_DIR, "biology_microscope_1797201255704.jpg"),
  history_map: join(ARTIFACT_DIR, "history_map_1797201256162.jpg"),
  campus_library: join(ARTIFACT_DIR, "campus_library_1797201258261.jpg"),
  kpss_study_planner: join(ARTIFACT_DIR, "kpss_study_planner_jpg_1797208821049.jpg"),
};

// ── 40 Realistic Turkish Community Profiles ───────────────────────────────────
const PROFILES = [
  // ── 14 Öğretmen ─────────────────────────────────────────────────────────────
  {
    key: "teacher_mat_lgs",
    email: "elif.karahan.mat@community.zigo.app",
    fullName: "Elif Karahan",
    role: "teacher",
    isVerified: true,
    isPremium: true,
    city: "İstanbul",
    district: "Kadıköy",
    schoolName: "Kadıköy Anadolu Ortaokulu",
    gradeLevel: "LGS Hazırlık",
    bio: "LGS Matematik Öğretmeni | Yeni nesil soru modelleme ve günlük 15 dakikalık problem rutini üzerine çalışıyorum.",
    areaNames: ["LGS Matematik", "7. Sınıf Matematik", "LGS Soru Çözüm Stratejileri"],
    reputationScore: 94,
    level: 9,
  },
  {
    key: "teacher_mat_yks",
    email: "kerem.demirci.yks@community.zigo.app",
    fullName: "Kerem Demirci",
    role: "teacher",
    isVerified: true,
    isPremium: true,
    city: "Ankara",
    district: "Çankaya",
    schoolName: "Çankaya Fen Lisesi",
    gradeLevel: "YKS / TYT / AYT Hazırlık",
    bio: "TYT-AYT Matematik & Geometri | Fonksiyonlar, Limit-Türev-İntegral ve hız kazandıran problem çözümleri.",
    areaNames: ["YKS Matematik", "TYT Matematik", "AYT Matematik"],
    reputationScore: 98,
    level: 11,
  },
  {
    key: "teacher_turkce",
    email: "zeynep.aksoy.tr@community.zigo.app",
    fullName: "Zeynep Aksoy",
    role: "teacher",
    isVerified: true,
    isPremium: true,
    city: "İzmir",
    district: "Karşıyaka",
    schoolName: "Karşıyaka Atatürk Ortaokulu",
    gradeLevel: "LGS Hazırlık",
    bio: "Türkçe Öğretmeni | Paragrafın şifreleri, sözel mantık tablosu ve yazım kuralları pratikleri.",
    areaNames: ["LGS Türkçe", "TYT Türkçe", "Okuma Alışkanlığı Koçluğu"],
    reputationScore: 87,
    level: 8,
  },
  {
    key: "teacher_fen",
    email: "murat.yildirim.fen@community.zigo.app",
    fullName: "Murat Yıldırım",
    role: "teacher",
    isVerified: true,
    isPremium: true,
    city: "Bursa",
    district: "Nilüfer",
    schoolName: "Nilüfer Bilim Ortaokulu",
    gradeLevel: "8. Sınıf",
    bio: "Fen Bilimleri Öğretmeni | Deney düzenekleri, bağımlı-bağımsız değişken analizi ve günlük hayat fiziği.",
    areaNames: ["LGS Fen Bilimleri", "Popüler Bilim"],
    reputationScore: 78,
    level: 8,
  },
  {
    key: "teacher_fizik",
    email: "caner.ozkan.fizik@community.zigo.app",
    fullName: "Caner Özkan",
    role: "teacher",
    isVerified: true,
    isPremium: true,
    city: "İstanbul",
    district: "Üsküdar",
    schoolName: "Üsküdar Fen ve Teknoloji Lisesi",
    gradeLevel: "12. Sınıf",
    bio: "Fizik Öğretmeni | TYT-AYT grafik okuma, mekanik ve modern fizik görselleştirmeleri.",
    areaNames: ["YKS Fizik", "AYT Fizik", "TYT Fen Bilimleri"],
    reputationScore: 89,
    level: 9,
  },
  {
    key: "teacher_biyoloji",
    email: "selin.tunc.bio@community.zigo.app",
    fullName: "Selin Tunç",
    role: "teacher",
    isVerified: true,
    isPremium: false,
    city: "Antalya",
    district: "Muratpaşa",
    schoolName: "Muratpaşa Anadolu Lisesi",
    gradeLevel: "11. Sınıf",
    bio: "Biyoloji Öğretmeni | Sistemler, genetik ve kavram haritalarıyla kalıcı öğrenme notları.",
    areaNames: ["YKS Biyoloji", "AYT Biyoloji"],
    reputationScore: 65,
    level: 7,
  },
  {
    key: "teacher_pdr",
    email: "deniz.aydin.pdr@community.zigo.app",
    fullName: "Deniz Aydın",
    role: "teacher",
    isVerified: true,
    isPremium: true,
    city: "Ankara",
    district: "Yenimahalle",
    schoolName: "Yenimahalle Rehberlik Merkezi",
    gradeLevel: "Hepsi (Tüm Sınıflar)",
    bio: "PDR Uzmanı & Sınav Koçu | Tur atma taktiği, deneme analizi defteri ve sınav kaygısı yönetimi.",
    areaNames: ["PDR & Psikolojik Danışmanlık", "LGS Koçluk", "YKS Koçluk"],
    reputationScore: 95,
    level: 10,
  },
  {
    key: "teacher_ingilizce",
    email: "melis.korkmaz.eng@community.zigo.app",
    fullName: "Melis Korkmaz",
    role: "teacher",
    isVerified: true,
    isPremium: false,
    city: "İzmir",
    district: "Bornova",
    schoolName: "Bornova Koleji",
    gradeLevel: "6. Sınıf",
    bio: "İngilizce Öğretmeni | Bağlam temelli kelime öğrenme, günlük 10 dakika okuma ve dinleme pratiği.",
    areaNames: ["5-8. Sınıf İngilizce", "İngilizce Temel Seviye", "Dil Öğrenme"],
    reputationScore: 61,
    level: 6,
  },
  {
    key: "teacher_kimya",
    email: "burak.ertas.kimya@community.zigo.app",
    fullName: "Burak Ertaş",
    role: "teacher",
    isVerified: true,
    isPremium: true,
    city: "Eskişehir",
    district: "Tepebaşı",
    schoolName: "Eskişehir Anadolu Lisesi",
    gradeLevel: "YKS / TYT / AYT Hazırlık",
    bio: "Kimya Öğretmeni | Mol kavramı, kimyasal denge ve organik kimya reaksiyon haritaları.",
    areaNames: ["YKS Kimya", "AYT Kimya", "TYT Fen Bilimleri"],
    reputationScore: 84,
    level: 8,
  },
  {
    key: "teacher_edebiyat",
    email: "ayse.kilic.edeb@community.zigo.app",
    fullName: "Ayşe Kılıç",
    role: "teacher",
    isVerified: true,
    isPremium: true,
    city: "Konya",
    district: "Selçuklu",
    schoolName: "Selçuklu Sosyal Bilimler Lisesi",
    gradeLevel: "12. Sınıf",
    bio: "Türk Dili ve Edebiyatı | Divan edebiyatı mazmunları, Cumhuriyet dönemi eser-yazar eşleştirmeleri.",
    areaNames: ["YKS Edebiyat", "AYT Edebiyat", "TYT Türkçe"],
    reputationScore: 82,
    level: 8,
  },
  {
    key: "teacher_tarih",
    email: "serkan.polat.tarih@community.zigo.app",
    fullName: "Serkan Polat",
    role: "teacher",
    isVerified: true,
    isPremium: false,
    city: "Adana",
    district: "Çukurova",
    schoolName: "Çukurova Anadolu Lisesi",
    gradeLevel: "8. Sınıf",
    bio: "Tarih & İnkılap Tarihi Öğretmeni | Kronolojik neden-sonuç zinciri ve harita okuma teknikleri.",
    areaNames: ["LGS İnkılap Tarihi", "YKS Tarih", "AYT Tarih"],
    reputationScore: 74,
    level: 7,
  },
  {
    key: "teacher_cografya",
    email: "gamze.ozturk.cog@community.zigo.app",
    fullName: "Gamze Öztürk",
    role: "teacher",
    isVerified: true,
    isPremium: true,
    city: "Samsun",
    district: "Atakum",
    schoolName: "Atakum Fen Lisesi",
    gradeLevel: "10. Sınıf",
    bio: "Coğrafya Öğretmeni | Harita bilgisi, iklim tipleri ve Türkiye'nin yer şekilleri görsel özetleri.",
    areaNames: ["YKS Coğrafya", "TYT Sosyal Bilimler", "Coğrafya ve Seyahat"],
    reputationScore: 76,
    level: 7,
  },
  {
    key: "teacher_sinif",
    email: "esra.demirbas.ilkokul@community.zigo.app",
    fullName: "Esra Demirbaş",
    role: "teacher",
    isVerified: true,
    isPremium: true,
    city: "Gaziantep",
    district: "Şehitkamil",
    schoolName: "Şehitkamil Cumhuriyet İlkokulu",
    gradeLevel: "3. Sınıf",
    bio: "Sınıf Öğretmeni | Zihinden toplama-çıkarma, okuduğunu anlama ve oyunla öğrenme etkinlikleri.",
    areaNames: ["İlkokul Okuma-Yazma", "3. Sınıf Matematik", "1-4. Sınıf Türkçe"],
    reputationScore: 88,
    level: 9,
  },
  {
    key: "teacher_bilisim",
    email: "emre.yaman.kod@community.zigo.app",
    fullName: "Emre Yaman",
    role: "teacher",
    isVerified: true,
    isPremium: true,
    city: "Trabzon",
    district: "Ortahisar",
    schoolName: "Ortahisar BİLSEM",
    gradeLevel: "7. Sınıf",
    bio: "Bilişim Teknolojileri & Robotik | Algoritma mantığı, Scratch ve Python temelleri.",
    areaNames: ["Ortaokul Kodlama", "Ortaokul Robotik", "Kodlama ve Algoritma"],
    reputationScore: 85,
    level: 8,
  },

  // ── 5 Eğitim Kurumu ─────────────────────────────────────────────────────────
  {
    key: "inst_cankaya",
    email: "iletisim@cankayaakademikurs.community.zigo.app",
    fullName: "Çankaya Akademi Kurs Merkezi",
    role: "education_institution",
    organizationType: "kurs",
    isVerified: true,
    isPremium: true,
    city: "Ankara",
    district: "Çankaya",
    gradeLevel: "YKS / TYT / AYT Hazırlık",
    bio: "Ankara Çankaya'da birebir etüt, haftalık deneme kulübü ve kişiselleştirilmiş YKS-LGS takip programı.",
    areaNames: ["YKS Deneme Koçluğu", "LGS Deneme Koçluğu", "YKS Matematik"],
    reputationScore: 96,
    level: 12,
  },
  {
    key: "inst_kadikoy",
    email: "bilgi@kadikoyfenatolyesi.community.zigo.app",
    fullName: "Kadıköy Fen ve Matematik Atölyesi",
    role: "education_institution",
    organizationType: "egitim_kurumu",
    isVerified: true,
    isPremium: true,
    city: "İstanbul",
    district: "Kadıköy",
    gradeLevel: "LGS Hazırlık",
    bio: "Küçük gruplarla yeni nesil matematik ve deney temelli fen bilimleri atölyeleri.",
    areaNames: ["LGS Matematik", "LGS Fen Bilimleri", "Robotik ve STEM"],
    reputationScore: 92,
    level: 11,
  },
  {
    key: "inst_nilufer",
    email: "destek@niluferetut.community.zigo.app",
    fullName: "Nilüfer Başarı Etüt Merkezi",
    role: "education_institution",
    organizationType: "egitim_kurumu",
    isVerified: true,
    isPremium: true,
    city: "Bursa",
    district: "Nilüfer",
    gradeLevel: "8. Sınıf",
    bio: "Ödev takibi, konu tamamlama etütleri ve veli-öğretmen koordinasyonlu ortaokul destek merkezi.",
    areaNames: ["Ödev Koçluğu (Ortaokul)", "LGS Çalışma Programı Koçluğu"],
    reputationScore: 88,
    level: 10,
  },
  {
    key: "inst_karsiyaka",
    email: "kayit@karsiyakabilimkoleji.community.zigo.app",
    fullName: "Karşıyaka Bilim ve Sanat Okulları",
    role: "education_institution",
    organizationType: "okul",
    isVerified: true,
    isPremium: true,
    city: "İzmir",
    district: "Karşıyaka",
    gradeLevel: "Hepsi (Tüm Sınıflar)",
    bio: "STEM, yabancı dil ve proje tabanlı öğrenme odaklı çağdaş okul ekosistemi.",
    areaNames: ["Robotik ve STEM", "5-8. Sınıf İngilizce", "1-4. Sınıf Fen Bilimleri"],
    reputationScore: 93,
    level: 11,
  },
  {
    key: "inst_kayseri",
    email: "merhaba@erciyesykskamp.community.zigo.app",
    fullName: "Erciyes YKS Kamp ve Koçluk Merkezi",
    role: "education_institution",
    organizationType: "kurs",
    isVerified: true,
    isPremium: true,
    city: "Kayseri",
    district: "Melikgazi",
    gradeLevel: "YKS / TYT / AYT Hazırlık",
    bio: "TYT-AYT seri deneme kampları, kütüphane etütleri ve birebir soru çözüm saatleri.",
    areaNames: ["YKS Çalışma Programı Koçluğu", "TYT Matematik", "AYT Fizik"],
    reputationScore: 86,
    level: 10,
  },

  // ── 4 Eğitim Platformu ──────────────────────────────────────────────────────
  {
    key: "plat_soruanaliz",
    email: "merhaba@soruanaliz.community.zigo.app",
    fullName: "SoruAnaliz Dijital Akademi",
    role: "education_platform",
    organizationType: "egitim_platformu",
    isVerified: true,
    isPremium: true,
    city: "İstanbul",
    district: "Beşiktaş",
    gradeLevel: "Hepsi (Tüm Sınıflar)",
    bio: "MEB ve ÖSYM müfredatına uyumlu konu özetleri, kazanım haritaları ve akıllı deneme analizi rehberleri.",
    areaNames: ["YKS Genel Hazırlık", "Çalışma Teknikleri", "TYT Türkçe"],
    reputationScore: 97,
    level: 13,
  },
  {
    key: "plat_kodlab",
    email: "ekip@kodlabegitim.community.zigo.app",
    fullName: "KodLab Genç Akademi",
    role: "education_platform",
    organizationType: "egitim_platformu",
    isVerified: true,
    isPremium: true,
    city: "Ankara",
    district: "Çankaya",
    gradeLevel: "10. Sınıf",
    bio: "Ortaokul ve lise öğrencileri için Python, algoritma mantığı ve yapay zeka okuryazarlığı içerikleri.",
    areaNames: ["Kodlama ve Algoritma", "Yapay Zeka", "Lise Kodlama"],
    reputationScore: 91,
    level: 11,
  },
  {
    key: "plat_ilkokul",
    email: "iletisim@minikadimlar.community.zigo.app",
    fullName: "Minik Adımlar Öğrenme Platformu",
    role: "education_platform",
    organizationType: "egitim_platformu",
    isVerified: true,
    isPremium: true,
    city: "İzmir",
    district: "Konak",
    gradeLevel: "4. Sınıf",
    bio: "İlkokul 1-4. sınıf öğrencileri için okuma anlama, zihinden matematik ve evde güvenli etkinlik rehberleri.",
    areaNames: ["İlkokul Okuma-Yazma", "4. Sınıf Matematik", "1-4. Sınıf Türkçe"],
    reputationScore: 89,
    level: 9,
  },
  {
    key: "plat_dilkoprusu",
    email: "info@dilkoprusu.community.zigo.app",
    fullName: "DilKöprüsü Online Akademi",
    role: "education_platform",
    organizationType: "egitim_platformu",
    isVerified: true,
    isPremium: true,
    city: "Mersin",
    district: "Yenişehir",
    gradeLevel: "9-12. Sınıf İngilizce",
    bio: "İngilizce ve Almanca kelime kartları, günlük okuma parçaları ve YDT hazırlık pratikleri.",
    areaNames: ["9-12. Sınıf İngilizce", "Dil Öğrenme", "İngilizce"],
    reputationScore: 85,
    level: 9,
  },

  // ── 4 Yayınevi ──────────────────────────────────────────────────────────────
  {
    key: "pub_anadolu",
    email: "yayin@anadoluyeninesil.community.zigo.app",
    fullName: "Anadolu Yeni Nesil Yayınları",
    role: "publisher",
    organizationType: "yayinevi",
    isVerified: true,
    isPremium: true,
    city: "Ankara",
    district: "Yenimahalle",
    gradeLevel: "LGS Hazırlık",
    bio: "Aşamalı öğrenme modeline göre hazırlanmış LGS & TYT soru bankaları ve beceri temelli fasiküller.",
    areaNames: ["LGS Matematik", "LGS Türkçe", "LGS Fen Bilimleri"],
    reputationScore: 95,
    level: 12,
  },
  {
    key: "pub_prizma",
    email: "editor@prizmaakademi.community.zigo.app",
    fullName: "Prizma Akademi Yayıncılık",
    role: "publisher",
    organizationType: "yayinevi",
    isVerified: true,
    isPremium: true,
    city: "İstanbul",
    district: "Ümraniye",
    gradeLevel: "YKS / TYT / AYT Hazırlık",
    bio: "TYT-AYT branş denemeleri, video çözümlü problem fasikülleri ve ÖSYM tarzı özgün sorular.",
    areaNames: ["TYT Matematik", "AYT Matematik", "AYT Fizik"],
    reputationScore: 92,
    level: 12,
  },
  {
    key: "pub_okyanus_otesi",
    email: "destek@okyanusotesi.community.zigo.app",
    fullName: "Okyanus Ötesi Kitap & Test",
    role: "publisher",
    organizationType: "yayinevi",
    isVerified: true,
    isPremium: true,
    city: "İstanbul",
    district: "Bakırköy",
    gradeLevel: "5. Sınıf",
    bio: "İlkokul ve ortaokul düzeyinde okuma kitapları, görsel destekli fen ve sosyal etkinlik fasikülleri.",
    areaNames: ["5. Sınıf Matematik", "Kitap ve Okuma", "Okuma Alışkanlığı Koçluğu"],
    reputationScore: 84,
    level: 10,
  },
  {
    key: "pub_kuzey",
    email: "yayin@kuzeyyildizideneme.community.zigo.app",
    fullName: "Kuzey Yıldızı Deneme Yayınları",
    role: "publisher",
    organizationType: "yayinevi",
    isVerified: true,
    isPremium: true,
    city: "Ankara",
    district: "Keçiören",
    gradeLevel: "YKS / TYT / AYT Hazırlık",
    bio: "Türkiye geneli deneme sınavları, TYT Paragraf 25'li ve AYT Fen karma branş setleri.",
    areaNames: ["TYT Türkçe", "YKS Biyoloji", "YKS Kimya"],
    reputationScore: 87,
    level: 10,
  },

  // ── +6 Ek Öğretmen (Farklı İller & Branşlar) ────────────────────────────────
  {
    key: "teacher_geometri",
    email: "tolga.avci.geo@community.zigo.app",
    fullName: "Tolga Avcı",
    role: "teacher",
    isVerified: true,
    isPremium: true,
    city: "Kocaeli",
    district: "İzmit",
    schoolName: "İzmit Fen Lisesi",
    gradeLevel: "YKS / TYT / AYT Hazırlık",
    bio: "Geometri Öğretmeni | Katı cisimler, çemberde açı ve analitik geometri görselleştirmeleri.",
    areaNames: ["YKS Matematik", "AYT Matematik", "LGS Matematik"],
    reputationScore: 91,
    level: 10,
  },
  {
    key: "teacher_felsefe",
    email: "pelin.eren.felsefe@community.zigo.app",
    fullName: "Pelin Eren",
    role: "teacher",
    isVerified: true,
    isPremium: true,
    city: "Muğla",
    district: "Menteşe",
    schoolName: "Muğla Anadolu Lisesi",
    gradeLevel: "11. Sınıf",
    bio: "Felsefe Grubu Öğretmeni | TYT Felsefe kavramları, mantık ve eleştirel düşünme pratikleri.",
    areaNames: ["YKS Felsefe", "Felsefe ve Mantık", "TYT Sosyal Bilimler"],
    reputationScore: 79,
    level: 8,
  },
  {
    key: "teacher_almanca",
    email: "hakan.uzun.de@community.zigo.app",
    fullName: "Hakan Uzun",
    role: "teacher",
    isVerified: true,
    isPremium: false,
    city: "Denizli",
    district: "Pamukkale",
    schoolName: "Pamukkale Anadolu Lisesi",
    gradeLevel: "9-12. Sınıf Almanca",
    bio: "Almanca Öğretmeni | Artikel (der/die/das) ipuçları ve günlük diyalog kalıpları.",
    areaNames: ["9-12. Sınıf Almanca", "5-8. Sınıf Almanca", "Dil Öğrenme"],
    reputationScore: 72,
    level: 7,
  },
  {
    key: "teacher_kpss",
    email: "sinan.acar.kpss@community.zigo.app",
    fullName: "Sinan Acar",
    role: "teacher",
    isVerified: true,
    isPremium: true,
    city: "Diyarbakır",
    district: "Kayapınar",
    schoolName: "Kayapınar Akademi",
    gradeLevel: "Hepsi (Tüm Sınıflar)",
    bio: "KPSS & DGS Matematik | Sayısal mantık, tablo-grafik yorumlama ve hızlı işlem teknikleri.",
    areaNames: ["KPSS Genel Yetenek", "DGS Matematik", "ALES Sayısal"],
    reputationScore: 88,
    level: 9,
  },
  {
    key: "teacher_muzik",
    email: "dilara.san.muzik@community.zigo.app",
    fullName: "Dilara Şan",
    role: "teacher",
    isVerified: true,
    isPremium: false,
    city: "Eskişehir",
    district: "Odunpazarı",
    schoolName: "Odunpazarı Güzel Sanatlar Lisesi",
    gradeLevel: "5. Sınıf",
    bio: "Müzik & Sanat Eğitimi | Ritim duygusu, nota okuma ve odaklanmayı artıran dinleme önerileri.",
    areaNames: ["Sanat ve Müzik", "5-8. Sınıf Müzik"],
    reputationScore: 69,
    level: 7,
  },
  {
    key: "teacher_ozelegitim",
    email: "nihal.kaya.ozel@community.zigo.app",
    fullName: "Nihal Kaya",
    role: "teacher",
    isVerified: true,
    isPremium: true,
    city: "Kayseri",
    district: "Talas",
    schoolName: "Talas RAM",
    gradeLevel: "1-4. Sınıf",
    bio: "Özel Eğitim Uzmanı | Disleksi farkındalığı, çok duyulu okuma ve dikkat geliştirme oyunları.",
    areaNames: ["Özel Eğitim Desteği", "İlkokul Okuma-Yazma"],
    reputationScore: 90,
    level: 9,
  },

  // ── +2 Ek Kurum, +2 Ek Platform, +2 Ek Yayınevi ───────────────────────────
  {
    key: "inst_gaziantep",
    email: "bilgi@antepfenbilimleri.community.zigo.app",
    fullName: "Gaziantep Fen Bilimleri Kursu",
    role: "education_institution",
    organizationType: "kurs",
    isVerified: true,
    isPremium: true,
    city: "Gaziantep",
    district: "Şehitkamil",
    gradeLevel: "LGS Hazırlık",
    bio: "Gaziantep'te LGS & YKS birebir koçluk, haftalık deneme ve eksik tamamlama atölyeleri.",
    areaNames: ["LGS Matematik", "LGS Fen Bilimleri"],
    reputationScore: 89,
    level: 10,
  },
  {
    key: "inst_kocaeli_stem",
    email: "atolye@kocaelistem.community.zigo.app",
    fullName: "Kocaeli STEM ve Robotik Akademi",
    role: "education_institution",
    organizationType: "egitim_kurumu",
    isVerified: true,
    isPremium: true,
    city: "Kocaeli",
    district: "Gebze",
    gradeLevel: "8. Sınıf",
    bio: "Maker atölyesi, 3D tasarım, algoritma ve fen deneyleriyle uygulamalı eğitim merkezi.",
    areaNames: ["Robotik ve STEM", "Ortaokul Robotik"],
    reputationScore: 87,
    level: 10,
  },
  {
    key: "plat_kpss_ales",
    email: "destek@kpsszirve.community.zigo.app",
    fullName: "KPSS & ALES Hazırlık Platformu",
    role: "education_platform",
    organizationType: "egitim_platformu",
    isVerified: true,
    isPremium: true,
    city: "Ankara",
    district: "Kızılay",
    gradeLevel: "Hepsi (Tüm Sınıflar)",
    bio: "KPSS Genel Yetenek-Genel Kültür, ALES ve DGS için güncel konu özetleri ve çıkmış soru analizleri.",
    areaNames: ["KPSS Genel Kültür", "KPSS Genel Yetenek", "ALES Sayısal"],
    reputationScore: 93,
    level: 11,
  },
  {
    key: "plat_lgs_kulubu",
    email: "merhaba@lgskulubu.community.zigo.app",
    fullName: "LGS Deneme Kulübü Online",
    role: "education_platform",
    organizationType: "egitim_platformu",
    isVerified: true,
    isPremium: true,
    city: "İstanbul",
    district: "Bakırköy",
    gradeLevel: "LGS Hazırlık",
    bio: "8. sınıf öğrencilerine özel haftalık LGS analizleri, MEB örnek soru çözümleri ve koçluk.",
    areaNames: ["LGS Deneme Koçluğu", "LGS Matematik", "LGS Fen Bilimleri"],
    reputationScore: 91,
    level: 11,
  },
  {
    key: "pub_bilgi_koprusu",
    email: "editor@bilgikoprusu.community.zigo.app",
    fullName: "Bilgi Köprüsü Yayınları",
    role: "publisher",
    organizationType: "yayinevi",
    isVerified: true,
    isPremium: true,
    city: "İzmir",
    district: "Konak",
    gradeLevel: "YKS / TYT / AYT Hazırlık",
    bio: "Kavram haritalı konu özetleri, AYT Fizik-Kimya-Biyoloji soru bankaları.",
    areaNames: ["AYT Fizik", "AYT Kimya", "AYT Biyoloji"],
    reputationScore: 88,
    level: 10,
  },
  {
    key: "pub_akademik_zirve",
    email: "yayin@akademikzirve.community.zigo.app",
    fullName: "Akademik Zirve Yayınevi",
    role: "publisher",
    organizationType: "yayinevi",
    isVerified: true,
    isPremium: true,
    city: "Bursa",
    district: "Osmangazi",
    gradeLevel: "İlkokul",
    bio: "İlkokul 1-4. sınıf okuma setleri, dikkat geliştirme ve zihinden matematik kitapları.",
    areaNames: ["1-4. Sınıf Türkçe", "4. Sınıf Matematik"],
    reputationScore: 85,
    level: 9,
  },

  // ── 9 Öğrenci ───────────────────────────────────────────────────────────────
  {
    key: "stu_arda",
    email: "arda.yilmaz.8b@community.zigo.app",
    fullName: "Arda Yılmaz",
    role: "student",
    isVerified: false,
    isPremium: true,
    city: "İstanbul",
    district: "Kadıköy",
    gradeLevel: "8. Sınıf",
    classroom: "8-B",
    schoolName: "Göztepe Ortaokulu",
    bio: "8. sınıf LGS adayı | Hedef Kadıköy Anadolu, her gün 20 paragraf + 20 yeni nesil matematik!",
    areaNames: ["LGS Matematik", "LGS Fen Bilimleri", "LGS Türkçe"],
    reputationScore: 34,
    level: 4,
  },
  {
    key: "stu_defne",
    email: "defne.kaya.12@community.zigo.app",
    fullName: "Defne Kaya",
    role: "student",
    isVerified: false,
    isPremium: true,
    city: "Ankara",
    district: "Çankaya",
    gradeLevel: "12. Sınıf",
    classroom: "12-MF-A",
    schoolName: "Bahçelievler Anadolu Lisesi",
    bio: "YKS Sayısal 2026 | Deneme hata defteri tutarak netlerimi yükseltmeye çalışıyorum.",
    areaNames: ["YKS Matematik", "YKS Fizik", "YKS Biyoloji"],
    reputationScore: 42,
    level: 5,
  },
  {
    key: "stu_emir",
    email: "emir.sahin.11@community.zigo.app",
    fullName: "Emir Şahin",
    role: "student",
    isVerified: false,
    isPremium: true,
    city: "İzmir",
    district: "Buca",
    gradeLevel: "11. Sınıf",
    classroom: "11-EA",
    schoolName: "Buca Fen ve Sosyal Bilimler Lisesi",
    bio: "11. sınıf Eşit Ağırlık | TYT Türkçe ve Tarih tekrarları + satranç.",
    areaNames: ["TYT Türkçe", "TYT Matematik", "Satranç"],
    reputationScore: 29,
    level: 3,
  },
  {
    key: "stu_ela",
    email: "ela.celik.6a@community.zigo.app",
    fullName: "Ela Çelik",
    role: "student",
    isVerified: false,
    isPremium: true,
    city: "Konya",
    district: "Selçuklu",
    gradeLevel: "6. Sınıf",
    classroom: "6-A",
    schoolName: "Selçuklu Cumhuriyet Ortaokulu",
    bio: "6. sınıf öğrencisi | Bilim, astronomi ve Scratch ile kodlama meraklısı.",
    areaNames: ["6. Sınıf Matematik", "Ortaokul Kodlama", "Astronomi"],
    reputationScore: 26,
    level: 3,
  },
  {
    key: "stu_mert",
    email: "mert.arslan.9c@community.zigo.app",
    fullName: "Mert Arslan",
    role: "student",
    isVerified: false,
    isPremium: true,
    city: "Bursa",
    district: "Osmangazi",
    gradeLevel: "9. Sınıf",
    classroom: "9-C",
    schoolName: "Osmangazi Anadolu Lisesi",
    bio: "9. sınıf | Mantık, kümeler ve Python algoritma öğrenmeye yeni başladım.",
    areaNames: ["9. Sınıf Matematik", "Lise Kodlama"],
    reputationScore: 22,
    level: 3,
  },
  {
    key: "stu_eylul",
    email: "eylul.koc.8a@community.zigo.app",
    fullName: "Eylül Koç",
    role: "student",
    isVerified: false,
    isPremium: true,
    city: "Antalya",
    district: "Kepez",
    gradeLevel: "8. Sınıf",
    classroom: "8-A",
    schoolName: "Kepez Bilim Ortaokulu",
    bio: "LGS 2026 | Fen deneyleri ve paragraf maratonları!",
    areaNames: ["LGS Fen Bilimleri", "LGS Türkçe"],
    reputationScore: 31,
    level: 4,
  },
  {
    key: "stu_yigit",
    email: "yigit.aydin.10b@community.zigo.app",
    fullName: "Yiğit Aydın",
    role: "student",
    isVerified: false,
    isPremium: false,
    city: "Eskişehir",
    district: "Odunpazarı",
    gradeLevel: "10. Sınıf",
    classroom: "10-B",
    schoolName: "Odunpazarı Anadolu Lisesi",
    bio: "10. sınıf | Fonksiyonlar, polinomlar ve yüzme antrenmanları.",
    areaNames: ["10. Sınıf Matematik", "Yüzme"],
    reputationScore: 19,
    level: 2,
  },
  {
    key: "stu_zeynep_s",
    email: "zeynep.sari.7d@community.zigo.app",
    fullName: "Zeynep Sarı",
    role: "student",
    isVerified: false,
    isPremium: true,
    city: "Samsun",
    district: "İlkadım",
    gradeLevel: "7. Sınıf",
    classroom: "7-D",
    schoolName: "İlkadım Atatürk Ortaokulu",
    bio: "7. sınıf | Rasyonel sayılar, İngilizce hikaye kitapları ve voleybol.",
    areaNames: ["7. Sınıf Matematik", "5-8. Sınıf İngilizce", "Voleybol"],
    reputationScore: 24,
    level: 3,
  },
  {
    key: "stu_berat",
    email: "berat.keskin.12@community.zigo.app",
    fullName: "Berat Keskin",
    role: "student",
    isVerified: false,
    isPremium: true,
    city: "Adana",
    district: "Seyhan",
    gradeLevel: "12. Sınıf",
    classroom: "12-TM",
    schoolName: "Seyhan Anadolu Lisesi",
    bio: "YKS Eşit Ağırlık | Edebiyat-Tarih tekrarları ve günlük 30 TYT matematik.",
    areaNames: ["TYT Matematik", "AYT Edebiyat", "AYT Tarih"],
    reputationScore: 38,
    level: 4,
  },

  // ── 4 Veli ──────────────────────────────────────────────────────────────────
  {
    key: "par_hatice",
    email: "hatice.yilmaz.veli@community.zigo.app",
    fullName: "Hatice Yılmaz",
    role: "parent",
    isVerified: false,
    isPremium: true,
    city: "İstanbul",
    district: "Kadıköy",
    gradeLevel: "LGS Hazırlık",
    bio: "8. sınıf velisi | Çocuğumun LGS sürecinde stres yönetimi ve düzenli uyku alışkanlığına destek oluyorum.",
    areaNames: ["Veli: LGS Hazırlık Rehberi", "Veli: Sınav Dönemi Desteği", "Ebeveyn Rehberliği"],
    reputationScore: 31,
    level: 4,
  },
  {
    key: "par_hasan",
    email: "hasan.demir.veli@community.zigo.app",
    fullName: "Hasan Demir",
    role: "parent",
    isVerified: false,
    isPremium: true,
    city: "Adana",
    district: "Çukurova",
    gradeLevel: "YKS / TYT / AYT Hazırlık",
    bio: "Lise son sınıf velisi | Evde sakin çalışma ortamı ve verimli rehberlik iş birliği.",
    areaNames: ["Veli: YKS Hazırlık Rehberi", "Veli: Rehber Öğretmen İşbirliği"],
    reputationScore: 27,
    level: 3,
  },
  {
    key: "par_sevgi",
    email: "sevgi.koc.veli@community.zigo.app",
    fullName: "Sevgi Koç",
    role: "parent",
    isVerified: false,
    isPremium: true,
    city: "Antalya",
    district: "Kepez",
    gradeLevel: "8. Sınıf",
    bio: "Ortaokul velisi | Haftalık kitap okuma saati ve ekran dengesi konusunda paylaşımlar.",
    areaNames: ["Veli: Dijital Güvenlik", "Veli: Öğrenme Rutini"],
    reputationScore: 25,
    level: 3,
  },
  {
    key: "par_mehmet",
    email: "mehmet.celik.veli@community.zigo.app",
    fullName: "Mehmet Çelik",
    role: "parent",
    isVerified: false,
    isPremium: true,
    city: "Konya",
    district: "Selçuklu",
    gradeLevel: "6. Sınıf",
    bio: "6. sınıf velisi | Ödev takibi ve çocuğun ilgi alanlarını keşfetme süreci.",
    areaNames: ["Veli: Ödev Takibi Koçluğu", "Veli: Motivasyon ve Ödül"],
    reputationScore: 23,
    level: 3,
  },
];

// ── 52 Realistic Research-Backed Educational Posts with Visual Specs ──────────
const POSTS = [
  // Discoverable Creator Posts (42 posts)
  {
    authorKey: "teacher_mat_lgs",
    areaName: "LGS Matematik",
    title: "Yeni Nesil Matematikte 5 Adımlı Modelleme Yöntemi",
    caption:
      "LGS Matematik sorularında uzun hikayeden korkmayın! 5 adımlı altın yöntem: 1) Önce soru kökünü oku, 2) Hikayeyi cebirsel ifadeye çevir (ör. '3 katının 2 eksiği' → 3x-2), 3) Grafik/şekildeki birimleri kontrol et, 4) Modellemeden işleme geçme, 5) Şıklarla mantık kontrolü yap. #LGSMatematik #YeniNesilSoru",
    postType: "micro",
    targetGrade: "LGS Hazırlık",
    daysAgo: 1,
    hour: 10,
    visual: {
      type: "card",
      badge: "LGS Matematik • Strateji",
      title: "Yeni Nesil Soruda 5 Adımlı Modelleme",
      bullets: [
        "Önce soru kökünü oku, ne aradığını netleştir",
        "Metni cebirsel ifadeye çevir (örn. 3x - 2)",
        "Grafik ve şekillerdeki birimleri (cm/m) kontrol et",
        "Modellemeyi bitirmeden işleme başlama",
      ],
      palette: "indigo",
    },
  },
  {
    authorKey: "teacher_mat_lgs",
    areaName: "LGS Matematik",
    title: "Çarpanlar ve Katlar: EBOB-EKOK Ayrımı Nasıl Yapılır?",
    caption:
      "Bütünden parçaya gidiyorsak (büyük çuvalları eşit poşetlere bölme, tarlanın etrafına eşit aralıklarla ağaç dikme) EBOB; parçadan bütüne gidiyorsak (küçük fayanslardan kare zemin yapma, nöbet/zil buluşma saatleri) EKOK kullanırız. Bugün 10 örnek soruyla pekiştirelim!",
    postType: "normal",
    targetGrade: "8. Sınıf",
    daysAgo: 4,
    hour: 16,
    visual: {
      type: "card",
      badge: "8. Sınıf • Çarpanlar ve Katlar",
      title: "EBOB mu EKOK mu? Tek Bakışta Ayırt Et",
      bullets: [
        "Bütünden Parçaya → EBOB (bölme, ağaç dikme, poşetleme)",
        "Parçadan Bütüne → EKOK (fayans döşeme, nöbet/zil)",
        "Birimler büyükten küçüğe iniyorsa EBOB kullan",
        "Ortak kat ve gelecek zaman soruluyorsa EKOK kur",
      ],
      palette: "violet",
    },
  },
  {
    authorKey: "teacher_mat_lgs",
    areaName: "LGS Matematik",
    title: "Üçgenler ve Geometrik Çizimlerle Sabah Rutini",
    caption:
      "Geometri ve üçgenler sorularında verilen tüm kenar ve açı bilgilerini şeklin üzerine aktarmadan çözüme geçmeyin. Her sabah 20 dakikalık temiz çizim + 10 soru pratiği göz aşinalığını hızlandırır.",
    postType: "normal",
    targetGrade: "8. Sınıf",
    daysAgo: 2,
    hour: 8,
    visual: { type: "photo", photoKey: "math_desk" },
  },
  {
    authorKey: "teacher_mat_yks",
    areaName: "TYT Matematik",
    title: "TYT Problemlerde Hız Kazanmanın 3 Kuralı",
    caption:
      "TYT'nin belirleyicisi problemlerdir. Günde rastgele 50 soru yerine, süre tutarak 15 özgün problem çözüp yapamadığınız sorunun denklemini sesli anlatarak kurmak 3 haftada hızınızı %40 artırır. Önce kesir, yaş ve yüzde problemlerinde tek bilinmeyenle kurgu kurmayı oturtun.",
    postType: "micro",
    targetGrade: "YKS / TYT / AYT Hazırlık",
    daysAgo: 1,
    hour: 13,
    visual: {
      type: "card",
      badge: "TYT Matematik • Problemler",
      title: "TYT Problemlerde Hız Kazanmanın 3 Kuralı",
      bullets: [
        "Süre tutarak günde 15 özgün problem çöz",
        "Tek bilinmeyenle (100x / k) denklem kurmayı seç",
        "Yapamadığın sorunun kurgusunu sesli anlat",
        "Kesir, yaş ve yüzde kalıplarını karıştırarak çalış",
      ],
      palette: "indigo",
    },
  },
  {
    authorKey: "teacher_mat_yks",
    areaName: "AYT Matematik",
    title: "AYT Limit-Türev-İntegral Üçlüsüne Başlamadan Önce",
    caption:
      "AYT Matematikte Limit ve Türev'in temeli sağlam bir Fonksiyonlar ve Polinomlar bilgisidir. Grafikte öteleme, simetri ve teğet eğimi kavramlarını görselleştirerek çalışın. Ezber formül değil, değişim hızı mantığı sizi hatasız çözüme götürür.",
    postType: "normal",
    targetGrade: "12. Sınıf",
    externalUrl: "https://tr.khanacademy.org/math/calculus-1",
    daysAgo: 5,
    hour: 18,
    visual: { type: "photo", photoKey: "classroom_graphs" },
  },
  {
    authorKey: "teacher_mat_yks",
    areaName: "AYT Matematik",
    title: "Trigonometri ve Logaritmada Kritik Özdeşlikler",
    caption:
      "AYT'de en garantili netler Trigonometri ve Logaritma'dan gelir. Birim çember üzerinde sin-cos işaretlerini ve yarım açı dönüşümlerini ezberlemek yerine dik üçgen üzerinden türetin.",
    postType: "micro",
    targetGrade: "12. Sınıf",
    daysAgo: 7,
    hour: 14,
    visual: {
      type: "card",
      badge: "AYT Matematik • Garanti Netler",
      title: "Trigonometri & Logaritma Tekrar Özeti",
      bullets: [
        "Birim çemberde bölge işaretlerini dik üçgenden çıkar",
        "sin²x + cos²x = 1 özdeşliğini dönüşümlerde kullan",
        "Logaritmada taban > 0, taban ≠ 1 ve iç > 0 şartını unutma",
        "Grafik sorularında eksen kesim noktalarını dene",
      ],
      palette: "sky",
    },
  },
  {
    authorKey: "teacher_turkce",
    areaName: "LGS Türkçe",
    title: "Paragrafın Şifreleri: Önce Soru Kökü, Sonra Geçiş İfadeleri",
    caption:
      "Paragraf sorularında her cümlenin altını çizmek dikkati dağıtır! Önce soru kökünü okuyun ('ulaşılamaz', 'değinilmemiştir'), ardından metindeki 'ancak, oysa, özellikle, kısacası' gibi yön değiştiren kelimeleri işaretleyin. LGS için günde 15-20, YKS için 25-30 süreli paragraf şart!",
    postType: "micro",
    targetGrade: "LGS Hazırlık",
    daysAgo: 2,
    hour: 9,
    visual: {
      type: "card",
      badge: "Türkçe • Paragraf Taktikleri",
      title: "Paragrafın Şifreleri: Odaklı Okuma",
      bullets: [
        "Önce soru kökünü oku ('ulaşılamaz', 'değinilmemiştir')",
        "Tüm metni çizme; 'ancak, oysa, kısacası' ifadelerini işaretle",
        "Paragraf sonunda zihninde tek cümlelik özet çıkar",
        "Her gün süre tutarak 15-25 paragraf antrenmanı yap",
      ],
      palette: "amber",
    },
  },
  {
    authorKey: "teacher_turkce",
    areaName: "TYT Türkçe",
    title: "Sözel Mantık Sorularında Tablo Kurma Tekniği",
    caption:
      "Sözel mantık soruları hafıza değil, kural takip oyunudur. Sıralama, eşleştirme veya yer değiştirme sorularında kesinlikle kafadan çözmeye çalışmayın; satır-sütun matrisi çizin ve kesin verilenlerden başlayarak olasılıkları eleyin.",
    postType: "normal",
    targetGrade: "YKS / TYT / AYT Hazırlık",
    daysAgo: 6,
    hour: 15,
    visual: {
      type: "card",
      badge: "Sözel Mantık • Çözüm Şeması",
      title: "Sözel Mantıkta Matris Tablosu Kurma",
      bullets: [
        "Asla kafadan çözme; satır-sütun tablosu çiz",
        "Önce kesin verilen öncülleri tabloya yerleştir",
        "Alternatif durumlar için 2. küçük senaryo aç",
        "'Kesinlikle yanlıştır' sorularında tüm ihtimalleri dene",
      ],
      palette: "rose",
    },
  },
  {
    authorKey: "teacher_fen",
    areaName: "LGS Fen Bilimleri",
    title: "Fen Deney Sorularının Anahtarı: Değişkenleri Doğru Bulmak",
    caption:
      "Deney düzeneği sorularında ilk soracağınız soru: 'İki düzenek arasında değiştirilen tek şey ne?' İşte o Bağımsız Değişken! Buna bağlı olarak ölçülen sonuç Bağımlı Değişken, sabit tutulan her şey Kontrol Edilen Değişkendir. Bir de grafiklerde gram/kilogram birim tuzağına dikkat!",
    postType: "micro",
    targetGrade: "8. Sınıf",
    daysAgo: 2,
    hour: 14,
    visual: {
      type: "card",
      badge: "LGS Fen Bilimleri • Deney Analizi",
      title: "Deney Düzeneklerinde 3 Değişken Kuralı",
      bullets: [
        "Bağımsız Değişken: Araştırmacının bilerek değiştirdiği tek şey",
        "Bağımlı Değişken: Değişime bağlı ölçülen sonuç",
        "Kontrol Edilen: Her iki düzenekte sabit tutulan koşullar",
        "Grafik eksenlerinde gram/kg ve dk/sn birimlerini kontrol et",
      ],
      palette: "emerald",
    },
  },
  {
    authorKey: "teacher_fen",
    areaName: "LGS Fen Bilimleri",
    title: "Katı Basıncını Günlük Hayatla Kavrayalım",
    caption:
      "Karda yürürken kar ayakkabısının batmaması veya bıçağın bilenince daha iyi kesmesi tamamen P = F/S (Basınç = Kuvvet / Yüzey Alanı) ilişkisidir. Yüzey alanı büyüdükçe basınç azalır. Günlük örneklerle zihninizde canlandırın!",
    postType: "normal",
    targetGrade: "8. Sınıf",
    daysAgo: 7,
    hour: 11,
    visual: { type: "photo", photoKey: "science_lab" },
  },
  {
    authorKey: "teacher_fen",
    areaName: "LGS Fen Bilimleri",
    title: "Mevsimler ve İklim: Eksen Eğikliği Notları",
    caption:
      "21 Haziran'da Kuzey Yarım Küre'de yaz başlarken Güney Yarım Küre'de kış başlar. Mevsimlerin oluşmasının temel nedeni Dünya'nın Güneş'e yakınlaşıp uzaklaşması DEĞİL, 23° 27' eksen eğikliği ve yıllık hareketidir!",
    postType: "micro",
    targetGrade: "8. Sınıf",
    daysAgo: 9,
    hour: 10,
    visual: {
      type: "card",
      badge: "8. Sınıf Fen • Ünite 1",
      title: "Mevsimlerin Oluşumu: 2 Temel Sebep",
      bullets: [
        "1) Dünya'nın 23° 27' eksen eğikliği",
        "2) Dünya'nın Güneş etrafındaki yıllık dolanımı",
        "Güneş ışınları dik geldikçe birim yüzeye düşen enerji artar",
        "Güneş'e mesafe değişimi mevsimleri oluşturmaz!",
      ],
      palette: "teal",
    },
  },
  {
    authorKey: "teacher_fizik",
    areaName: "YKS Fizik",
    title: "Fizik Grafiklerinde Eğim ve Alan Neyi Verir?",
    caption:
      "Hareket ve enerji sorularında formül ezberlemek yerine grafik dilini okuyun: Konum-zaman grafiğinin eğimi hızı, hız-zaman grafiğinin eğimi ivmeyi, altında kalan alan ise yer değiştirmeyi verir. Tüm mekanik ünitelerinde bu iki araç size yeter!",
    postType: "micro",
    targetGrade: "12. Sınıf",
    externalUrl: "https://ogmmateryal.eba.gov.tr",
    daysAgo: 3,
    hour: 17,
    visual: {
      type: "card",
      badge: "TYT-AYT Fizik • Hareket",
      title: "Fizik Grafiklerinde Eğim & Alan Özeti",
      bullets: [
        "Konum-Zaman (x-t) grafiğinin EĞİMİ → Hızı (v) verir",
        "Hız-Zaman (v-t) grafiğinin EĞİMİ → İvmeyi (a) verir",
        "Hız-Zaman (v-t) altında kalan ALAN → Yer değiştirmeyi verir",
        "İvme-Zaman (a-t) altında kalan ALAN → Hız değişimini verir",
      ],
      palette: "sky",
    },
  },
  {
    authorKey: "teacher_fizik",
    areaName: "AYT Fizik",
    title: "Elektrik ve Manyetizma: Sağ El Kuralı Pratiği",
    caption:
      "Akım geçen telin etrafındaki manyetik alan yönünü bulurken başparmağınızı akım (I) yönüne koyun, dört parmağınızın kıvrılma yönü manyetik alan (B) yönünü verir. Görselleştirerek 5 dakikada oturtabilirsiniz.",
    postType: "normal",
    targetGrade: "11. Sınıf",
    daysAgo: 8,
    hour: 15,
    visual: { type: "photo", photoKey: "classroom_graphs" },
  },
  {
    authorKey: "teacher_biyoloji",
    areaName: "YKS Biyoloji",
    title: "Biyoloji Sistemlerde Unutmamayı Sağlayan Kavram Haritası",
    caption:
      "Sinir, endokrin ve dolaşım sistemlerini tek tek ezberlemek yerine birbirine bağlayan bir şema çizin: Hipotalamus → Hipofiz → Hedef bez geri bildirim (feed-back) döngüsünü kendi cümlelerinizle 1 sayfada özetleyin.",
    postType: "normal",
    targetGrade: "11. Sınıf",
    daysAgo: 3,
    hour: 12,
    visual: {
      type: "card",
      badge: "AYT Biyoloji • Sistemler",
      title: "Endokrin Sistem Feed-Back Döngüsü",
      bullets: [
        "Hipotalamus RF salgılayarak Hipofizi uyarır",
        "Hipofiz TSH / ACTH / FSH hormonlarını kana verir",
        "Hedef bez hormon düzeyi artınca Hipofiz baskılanır",
        "Tüm sistemleri tek A4 kavram haritasında birleştir",
      ],
      palette: "emerald",
    },
  },
  {
    authorKey: "teacher_pdr",
    areaName: "LGS Koçluk",
    title: "Sınavda Paniklemeyi Önleyen 'Tur Atma Taktiği'",
    caption:
      "Zor bir yeni nesil soruda 1,5 dakikadan fazla takılmayın! Sorunun yanına yıldız koyup diğer soruya geçin. İlk turda yapabildiğiniz tüm soruları toplamak hem puanı garantiler hem de özgüveninizi yükselterek ikinci turda zor soruları çözmenizi kolaylaştırır.",
    postType: "micro",
    targetGrade: "Hepsi (Tüm Sınıflar)",
    daysAgo: 0,
    hour: 11,
    visual: {
      type: "card",
      badge: "PDR & Sınav Stratejisi",
      title: "Sınavda Paniklemeyi Önleyen Tur Atma Taktiği",
      bullets: [
        "1. Tur: 90 saniyede çözülemeyen soruya ★ koy ve geç",
        "Garanti ve hızlı soruları ilk turda puan hanene yaz",
        "2. Tur: Yıldızlı sorulara sakin ve yüksek moralle dön",
        "Zaman baskısı azaldıkça işlem hatan %50 düşer",
      ],
      palette: "rose",
    },
  },
  {
    authorKey: "teacher_pdr",
    areaName: "YKS Koçluk",
    title: "Deneme Sınavı Bir Sıralama Değil, Eksik Haritasıdır",
    caption:
      "Deneme çözdükten sonra sadece netinize bakıp kitapçığı kapatmayın. Yanlış veya boş bıraktığınız her sorunun altına mutlaka sebebini yazın: 'Dikkat hatası mı, kavram eksikliği mi, süre baskısı mı?' Gerçek net artışı bu analiz defterinden gelir.",
    postType: "normal",
    targetGrade: "YKS / TYT / AYT Hazırlık",
    daysAgo: 4,
    hour: 19,
    visual: { type: "photo", photoKey: "books_study" },
  },
  {
    authorKey: "teacher_ingilizce",
    areaName: "5-8. Sınıf İngilizce",
    title: "Kelime Ezberlemek Yerine Bağlam İçinde Kullanın",
    caption:
      "İngilizce kelimeleri liste halinde Türkçe karşılığıyla ezberlemek yerine, her gün öğrendiğiniz 5 yeni kelimeyi kendi hayatınızdan 1 kısa cümle içinde yazın. 8. sınıf LGS ünitelerindeki phrasal verb ve kalıplar böyle kalıcı olur!",
    postType: "micro",
    targetGrade: "6. Sınıf",
    daysAgo: 5,
    hour: 14,
    visual: {
      type: "card",
      badge: "İngilizce • Kelime Pratiği",
      title: "Kelimeyi Ezberleme, Cümlede Yaşat",
      bullets: [
        "Günde sadece 5 yeni kelime seç, liste yapma",
        "Her kelimeyle kendi hayatından 1 özgün cümle kur",
        "Eş anlamlıları (synonym) küçük renkli kartlara yaz",
        "Hafta sonu 10 dakikalık sesli okuma ile pekiştir",
      ],
      palette: "sky",
    },
  },
  {
    authorKey: "teacher_kimya",
    areaName: "YKS Kimya",
    title: "Mol Kavramını 3 Köprüyle Öğrenin",
    caption:
      "Mol sorularında kaybolmamak için her şeyi merkeze (n = mol) bağlayın: Kütle (m/MA), Tanecik Sayısı (N/NA) ve Normal Koşullarda Hacim (V/22,4). Önce verilen büyüklüğü mole çevirip sonra istenene geçin!",
    postType: "micro",
    targetGrade: "10. Sınıf",
    daysAgo: 2,
    hour: 11,
    visual: {
      type: "card",
      badge: "TYT-AYT Kimya • Mol Kavramı",
      title: "Mol Hesaplamalarında 3 Altın Köprü",
      bullets: [
        "Kütle köprüsü: n = m / MA (gram → mol)",
        "Tanecik köprüsü: n = N / 6,02×10²³",
        "Gaz hacmi (NŞA): n = V / 22,4 Litre",
        "Önce her şeyi mole çevir, sonra hedef birime geç",
      ],
      palette: "teal",
    },
  },
  {
    authorKey: "teacher_edebiyat",
    areaName: "AYT Edebiyat",
    title: "AYT Edebiyatta Eser-Yazar Eşleştirmesini Kolaylaştıran Yöntem",
    caption:
      "Tanzimat, Servetifünun ve Milli Edebiyat dönemlerini sadece yazar listesi olarak ezberlemeyin. Her dönemin temel zihniyetini (toplum için sanat / sanat için sanat / memleket edebiyatı) kavradığınızda eserleri hatırlamak çok kolaylaşır.",
    postType: "normal",
    targetGrade: "12. Sınıf",
    daysAgo: 3,
    hour: 16,
    visual: {
      type: "card",
      badge: "AYT Edebiyat • Dönem Özeti",
      title: "Eser-Yazar Hafıza Tekniği: Dönem Ruhu",
      bullets: [
        "Tanzimat I: Hak, hürriyet, vatan ve toplum için sanat",
        "Servetifünun: Bireysel temalar, ağır dil, hayal-hakikat",
        "Milli Edebiyat: Sade Türkçe, Anadolu ve halk yaşamı",
        "Her dönemden 5 kilit eseri 1 cümle özetiyle eşleştir",
      ],
      palette: "amber",
    },
  },
  {
    authorKey: "teacher_tarih",
    areaName: "LGS İnkılap Tarihi",
    title: "Kurtuluş Savaşı Kronolojisini Neden-Sonuç Zinciriyle Okuyun",
    caption:
      "LGS İnkılap Tarihi sorularında tarih ezberinden ziyade olayların birbiriyle bağlantısı sorulur: Amasya Genelgesi'nden Erzurum ve Sivas Kongreleri'ne giden milli egemenlik çizgisini tek bir zaman şeridinde görün.",
    postType: "micro",
    targetGrade: "8. Sınıf",
    daysAgo: 4,
    hour: 10,
    visual: {
      type: "card",
      badge: "LGS İnkılap Tarihi",
      title: "Milli Mücadele Neden-Sonuç Zinciri",
      bullets: [
        "19 Mayıs 1919: Samsun'a çıkış ve fiili başlangıç",
        "Amasya Genelgesi: Mücadelenin amacı, gerekçesi ve yöntemi",
        "Erzurum & Sivas: Bölgesel karardan ulusal birliğe",
        "23 Nisan 1920: TBMM'nin açılışı ve milli egemenlik",
      ],
      palette: "rose",
    },
  },
  {
    authorKey: "teacher_cografya",
    areaName: "YKS Coğrafya",
    title: "TYT Coğrafyada Harita Sorularını Kaçırmayın",
    caption:
      "Türkiye ve Dünya dilsiz haritası üzerinde 5 dakikada büyük iklim tiplerini, boğaz-kanalları ve Türkiye'deki başlıca dağ/ova/akarsuları işaretleyin. Haftada 1 boş harita doldurmak 5 netten 5'ini garantiler!",
    postType: "normal",
    targetGrade: "10. Sınıf",
    daysAgo: 6,
    hour: 13,
    visual: {
      type: "card",
      badge: "TYT Coğrafya • Harita Bilgisi",
      title: "Harita Sorularında 5/5 Yapma Rehberi",
      bullets: [
        "Boğaz ve kanalların (Süveyş, Panama, Hürmüz) yerini çiz",
        "Ekvatoral, Akdeniz ve Muson iklim kuşaklarını işaretle",
        "Türkiye'de kıvrım, kırık ve volkanik dağları ayır",
        "Haftada 1 kez dilsiz harita üzerinde 5 dk tekrar yap",
      ],
      palette: "emerald",
    },
  },
  {
    authorKey: "teacher_sinif",
    areaName: "3. Sınıf Matematik",
    title: "İlkokulda Zihinden İşlem Becerisini Oyunla Güçlendirelim",
    caption:
      "3. ve 4. sınıf öğrencilerimizle 10'a tamamlama ve onluk bozmadan zihinden toplama oyunları oynayarak hem işlem hızını hem de matematik özgüvenini artırıyoruz.",
    postType: "normal",
    targetGrade: "3. Sınıf",
    daysAgo: 2,
    hour: 15,
    visual: { type: "photo", photoKey: "reading_corner" },
  },
  {
    authorKey: "teacher_bilisim",
    areaName: "Ortaokul Kodlama",
    title: "Algoritma Kurarken Akış Şeması Neden Önemlidir?",
    caption:
      "Kod yazmaya başlamadan önce kağıda 'Başla → Girdi Al → Koşul Kontrol Et → Çıktı Ver → Bitir' adımlarını çizmek mantık hatalarını %80 azaltır.",
    postType: "micro",
    targetGrade: "7. Sınıf",
    daysAgo: 1,
    hour: 17,
    visual: { type: "photo", photoKey: "coding_stem" },
  },

  // Institutions
  {
    authorKey: "inst_cankaya",
    areaName: "YKS Deneme Koçluğu",
    title: "Hafta Sonu Türkiye Geneli TYT-AYT Analiz Oturumlarımız Başlıyor",
    caption:
      "Çankaya Akademi'de bu hafta sonu TYT genel denememizin ardından branş hocalarımızla birebir 'Yanlış Soru Çözüm Masası' kuruyoruz. Amaç çok soru görmek değil, kaçan her sorunun kök nedenini kapatmak!",
    postType: "normal",
    targetGrade: "YKS / TYT / AYT Hazırlık",
    daysAgo: 1,
    hour: 15,
    visual: {
      type: "card",
      badge: "Çankaya Akademi • Deneme Kulübü",
      title: "Hafta Sonu TYT-AYT Analiz & Etüt Masası",
      bullets: [
        "Cumartesi 09:30 Türkiye Geneli TYT Denemesi",
        "Anında optik okuma ve konu bazlı eksik karnesi",
        "Branş öğretmenleriyle birebir yanlış soru çözümü",
        "Haftalık kişiselleştirilmiş tekrar ödev çizelgesi",
      ],
      palette: "slate",
    },
  },
  {
    authorKey: "inst_kadikoy",
    areaName: "LGS Matematik",
    title: "Kadıköy'de LGS Sayısal Kampı: Görsel ve Deney Temelli Öğrenme",
    caption:
      "Matematik ve Fen Bilimlerini bir arada ele aldığımız yeni nesil kampımızda öğrencilerimiz önce deney düzeneğini kuruyor, ardından veriyi grafiğe ve cebirsel ifadeye döküyor. Kontenjan ve ders programı detayları profilimizde!",
    postType: "normal",
    targetGrade: "LGS Hazırlık",
    daysAgo: 2,
    hour: 16,
    visual: { type: "photo", photoKey: "science_lab" },
  },
  {
    authorKey: "inst_nilufer",
    areaName: "Ödev Koçluğu (Ortaokul)",
    title: "Ortaokulda Haftalık Ödev ve Tekrar Dengesi Nasıl Kurulur?",
    caption:
      "Okul dönüşü 45 dakikalık dinlenmenin ardından 25+5 Pomodoro tekniğiyle günlük ödevleri bitirmek, akşamın geri kalanını kitap okumaya ve aile zamanına ayırmayı sağlar. Nilüfer'deki etüt gruplarımızda bu rutini uyguluyoruz.",
    postType: "normal",
    targetGrade: "8. Sınıf",
    daysAgo: 6,
    hour: 11,
    visual: {
      type: "card",
      badge: "Nilüfer Başarı Etüt • Rutin",
      title: "Ortaokul İçin İdeal Akşam Çalışma Planı",
      bullets: [
        "Okul dönüşü 45 dk dinlenme + sağlıklı ara öğün",
        "1. Pomodoro (25+5 dk): Günün konu tekrarı",
        "2. Pomodoro (25+5 dk): Okul ödevleri ve 15 test sorusu",
        "Akşam 20 dk serbest kitap okuma ve erken uyku",
      ],
      palette: "emerald",
    },
  },
  {
    authorKey: "inst_karsiyaka",
    areaName: "Robotik ve STEM",
    title: "Karşıyaka Bilim Atölyesi'nde Arduino ve Sensör Projeleri",
    caption:
      "Öğrencilerimiz ultrasonik mesafe sensörü ve servo motorları kullanarak kendi akıllı engel aşan robotlarını programladı. Fizik ve matematik derslerindeki oran-orantı bilgileri pratiğe dönüştü!",
    postType: "normal",
    targetGrade: "7. Sınıf",
    daysAgo: 3,
    hour: 14,
    visual: { type: "photo", photoKey: "coding_stem" },
  },
  {
    authorKey: "inst_kayseri",
    areaName: "YKS Çalışma Programı Koçluğu",
    title: "YKS Kampında Günlük Net Takip Çizelgesi",
    caption:
      "TYT + AYT dengesini koruyarak haftada 2 genel deneme, her gün 150 kaliteli soru ve 30 dakika kavram tekrarıyla Erciyes YKS Kampı tam hız devam ediyor.",
    postType: "normal",
    targetGrade: "YKS / TYT / AYT Hazırlık",
    daysAgo: 5,
    hour: 10,
    visual: {
      type: "card",
      badge: "Erciyes YKS Kamp • Planlama",
      title: "Haftalık TYT + AYT Denge Programı",
      bullets: [
        "Sabah 09:00-11:30: TYT Paragraf + Problem hız bloku",
        "Öğleden sonra: AYT Matematik & Fen konu anlatımı",
        "Akşam: Günün yanlış sorularını hata defterine işleme",
        "Pazar günü: Haftalık genel değerlendirme ve dinlenme",
      ],
      palette: "indigo",
    },
  },

  // Platforms
  {
    authorKey: "plat_soruanaliz",
    areaName: "YKS Genel Hazırlık",
    title: "2026 YKS & LGS Güncel Konu Çerçevesi ve Çalışma Planı",
    caption:
      "TYT 9-10. sınıf temel yeterliliklerini, AYT ise 11-12. sınıf derinliğini ölçer. LGS ise tamamen 8. sınıf MEB müfredatı beceri temelli sorularından oluşur. Haftalık planınızda hem yeni konu hem de geriye dönük sarmal tekrarlara mutlaka yer açın.",
    postType: "micro",
    targetGrade: "Hepsi (Tüm Sınıflar)",
    externalUrl: "https://www.eba.gov.tr",
    daysAgo: 1,
    hour: 11,
    visual: {
      type: "card",
      badge: "SoruAnaliz • 2026 Sınav Rehberi",
      title: "LGS & YKS Güncel Müfredat Çerçevesi",
      bullets: [
        "LGS: Tamamen 8. sınıf MEB müfredatı (90 soru / 2 oturum)",
        "TYT: 9-10. sınıf temel yeterlilik ve yorum gücü (120 soru)",
        "AYT: 11-12. sınıf alan bilgisi ve derin analiz",
        "Her hafta mutlaka 1 kez geriye dönük sarmal tekrar yap",
      ],
      palette: "violet",
    },
  },
  {
    authorKey: "plat_kodlab",
    areaName: "Kodlama ve Algoritma",
    title: "Python ile Döngüler ve Problem Çözme Mantığı",
    caption:
      "Kodlama öğrenmek sadece yazılım yazmak değil, karmaşık bir problemi küçük adımlara bölmektir! Bu hafta lise ve ortaokul gruplarımız için 'for' ve 'while' döngüleriyle sayı tahmin oyunu algoritmasını paylaştık.",
    postType: "micro",
    targetGrade: "10. Sınıf",
    daysAgo: 3,
    hour: 15,
    visual: {
      type: "card",
      badge: "KodLab Genç • Python Temelleri",
      title: "Python'da for ve while Döngüsü Farkı",
      bullets: [
        "for döngüsü: Tekrar sayısı veya liste belli olduğunda",
        "while döngüsü: Bir koşul sağlandığı sürece devam eder",
        "break komutu döngüyü anında sonlandırır",
        "Sonsuz döngüye girmemek için sayaç/koşul güncellemeyi unutma",
      ],
      palette: "sky",
    },
  },
  {
    authorKey: "plat_ilkokul",
    areaName: "İlkokul Okuma-Yazma",
    title: "İlkokulda Okuma Anlama Hızını Artıran 10 Dakikalık Aile Oyunu",
    caption:
      "Çocuğunuzla günde 10 dakika sesli okuma yaptıktan sonra 'Sence hikayenin kahramanı bundan sonra ne yapacak?' diye sorun. Tahmin yürütme soruları okuduğunu anlama ve yaratıcı düşünme becerisini hızla geliştirir.",
    postType: "normal",
    targetGrade: "4. Sınıf",
    daysAgo: 4,
    hour: 10,
    visual: { type: "photo", photoKey: "reading_corner" },
  },
  {
    authorKey: "plat_dilkoprusu",
    areaName: "9-12. Sınıf İngilizce",
    title: "İngilizce Okuma Parçalarında Ana Fikri Yakalama İpuçları",
    caption:
      "Uzun İngilizce paragraflarda her kelimenin anlamını bilmek zorunda değilsiniz. İlk ve son cümleye odaklanın, 'however, therefore, although' bağlaçlarından sonra gelen yargıyı yakalayın!",
    postType: "micro",
    targetGrade: "11. Sınıf",
    daysAgo: 2,
    hour: 12,
    visual: {
      type: "card",
      badge: "DilKöprüsü • Reading Skills",
      title: "İngilizce Paragrafta Bağlaç Avı",
      bullets: [
        "İlk cümle genellikle konuyu (topic) tanıtır",
        "However / Although / Yet zıtlık ve asıl mesajı verir",
        "Therefore / Thus / As a result sonuç cümlesini gösterir",
        "Bilinmeyen kelimeyi cümle bağlamından tahmin et",
      ],
      palette: "teal",
    },
  },

  // Publishers
  {
    authorKey: "pub_anadolu",
    areaName: "LGS Matematik",
    title: "Aşamalı Kaynak Kullanımı: Önce Temel, Sonra Yeni Nesil",
    caption:
      "Bir konuyu öğrenir öğrenmez doğrudan en zor yeni nesil soru bankasına geçmek motivasyonu kırar. Önce 'Konu Pekiştirme' testleriyle işlem akıcılığı kazanın, ardından 'Beceri Temelli' sorularla yorum gücünüzü test edin.",
    postType: "normal",
    targetGrade: "LGS Hazırlık",
    daysAgo: 2,
    hour: 13,
    visual: { type: "photo", photoKey: "books_study" },
  },
  {
    authorKey: "pub_prizma",
    areaName: "TYT Matematik",
    title: "25'li TYT Paragraf ve Problem Karma Deneme Yaklaşımı",
    caption:
      "Sınav süresini yönetmenin yolu gerçek sınav temposunu evde yaşamaktan geçer. 25 paragraf + 15 problem karma setlerini 45 dakikada çözerek zihinsel dayanıklılığınızı artırabilirsiniz.",
    postType: "normal",
    targetGrade: "YKS / TYT / AYT Hazırlık",
    daysAgo: 5,
    hour: 12,
    visual: {
      type: "card",
      badge: "Prizma Akademi • Sınav Temposu",
      title: "45 Dakikalık Karma Hız Antrenmanı",
      bullets: [
        "25 TYT Paragraf sorusunu en fazla 23 dakikada bitir",
        "15 TYT Problem sorusuna 22 dakika süre tanı",
        "Süre bitince kalemi bırak, kalan soruları ikinci turda çöz",
        "Haftada 3 gün bu setle zihinsel dayanıklılık kazan",
      ],
      palette: "amber",
    },
  },
  {
    authorKey: "pub_okyanus_otesi",
    areaName: "5. Sınıf Matematik",
    title: "5. Sınıfta Kesirler ve Ondalık Gösterimi Günlük Hayatla Sevdirin",
    caption:
      "Görsel modeller ve mutfak ölçüleriyle desteklenen yeni etkinlik fasiküllerimizle 5. sınıf öğrencileri kesirlerde sıralama ve genişletme konularını ezbersiz öğreniyor.",
    postType: "normal",
    targetGrade: "5. Sınıf",
    daysAgo: 6,
    hour: 14,
    visual: { type: "photo", photoKey: "math_desk" },
  },
  {
    authorKey: "pub_kuzey",
    areaName: "TYT Türkçe",
    title: "Yazım Kuralları ve Noktalama İşaretlerinde En Çok Karıştırılan 4 Nokta",
    caption:
      "Birleşik kelimelerin yazımı, 'ki' ve 'de' bağlaçlarının ayrımı, noktalı virgülün kullanım alanları her yıl ÖSYM tarafından mutlaka yoklanır. Özet tablomuzu kaydedin!",
    postType: "micro",
    targetGrade: "YKS / TYT / AYT Hazırlık",
    daysAgo: 1,
    hour: 16,
    visual: {
      type: "card",
      badge: "Kuzey Yıldızı • Dil Bilgisi",
      title: "Yazım & Noktalamada 4 Kritik Kural",
      bullets: [
        "Anlam kayması varsa birleşik kelime BİTİŞİK yazılır",
        "Soru eki 'mı/mi' her zaman AYRI, ek fiille birleşik",
        "Noktalı virgül (;), virgülle ayrılmış grupları ayırır",
        "Bağlaç olan 'da/de' cümleden çıkarılınca anlam bozulmaz",
      ],
      palette: "slate",
    },
  },

  // Extra rich discoverable posts to populate all areas nicely
  {
    authorKey: "teacher_mat_lgs",
    areaName: "7. Sınıf Matematik",
    title: "7. Sınıfta Oran-Orantı ve Yüzdeler Neden LGS'nin Temelidir?",
    caption:
      "8. sınıf veri analizi, olasılık ve doğrusal denklemler konularının neredeyse tamamı 7. sınıf oran-orantı mantığına dayanır. Yüzde artış-azalış problemlerini şimdiden sağlamlaştırın.",
    postType: "micro",
    targetGrade: "7. Sınıf",
    daysAgo: 8,
    hour: 11,
    visual: {
      type: "card",
      badge: "7. Sınıf Matematik • Temel",
      title: "LGS'ye Hazırlayan 7. Sınıf Konuları",
      bullets: [
        "Rasyonel sayılarda çok adımlı işlemler",
        "Cebirsel ifadeler ve birinci dereceden denklemler",
        "Doğru ve ters orantı problemleri",
        "Yüzde hesapları ve daire grafiği yorumlama",
      ],
      palette: "indigo",
    },
  },
  {
    authorKey: "teacher_pdr",
    areaName: "LGS Motivasyon Koçluğu",
    title: "Motivasyon Beklemeyin, Mikro Alışkanlık Kurun",
    caption:
      "Dersin başına oturmak için ilham gelmesini beklemek yerine 'Sadece 10 dakika masa başında kalacağım' diyerek başlayın. Başladıktan sonra beynin direnci kırılır ve odak akışı kendiliğinden gelir.",
    postType: "micro",
    targetGrade: "Hepsi (Tüm Sınıflar)",
    daysAgo: 7,
    hour: 19,
    visual: {
      type: "card",
      badge: "Sınav Koçluğu • Alışkanlık",
      title: "10 Dakika Kuralıyla Başlama Direncini Kır",
      bullets: [
        "Motivasyon eylemden önce değil, başladıktan SONRA gelir",
        "Masanı bir akşam önceden sade ve hazır bırak",
        "Telefonu başka odaya koyup 25 dk odak zamanlayıcısı aç",
        "Küçük günlük tutarlılık, hafta sonu maratonundan güçlüdür",
      ],
      palette: "rose",
    },
  },
  {
    authorKey: "plat_soruanaliz",
    areaName: "LGS Soru Çözüm Stratejileri",
    title: "LGS Sayısal Oturumda Süre Dağılımı Önerisi",
    caption:
      "80 dakikalık LGS Sayısal oturumda Fen Bilimleri'ne 28-30 dakika, Matematik'e 45-48 dakika ayırıp son 5 dakikayı optik ve birim kontrolüne bırakmak en dengeli stratejidir.",
    postType: "micro",
    targetGrade: "LGS Hazırlık",
    daysAgo: 9,
    hour: 13,
    visual: {
      type: "card",
      badge: "LGS Sayısal • Süre Planı",
      title: "80 Dakikalık LGS Sayısal Zaman Yönetimi",
      bullets: [
        "28-30 dk: Fen Bilimleri (20 soru, hızlı ve net başlangıç)",
        "45-48 dk: Matematik (20 yeni nesil soru + tur atma)",
        "Son 5 dk: Optik kodlama ve boş/yıldızlı soru kontrolü",
        "Her denemede aynı sırayla çözüp refleks geliştir",
      ],
      palette: "violet",
    },
  },
  {
    authorKey: "teacher_biyoloji",
    areaName: "AYT Biyoloji",
    title: "Mitoz ve Mayoz Bölünme Farkları Tek Tabloda",
    caption:
      "Krossing-over, tetrat, sinapsis sadece Mayoz I'de görülür; kromozom sayısı Mayoz I sonunda yarıya iner. DNA replikasyonu ise bölünme öncesinde İnterfaz'da bir kez gerçekleşir!",
    postType: "micro",
    targetGrade: "10. Sınıf",
    daysAgo: 10,
    hour: 15,
    visual: {
      type: "card",
      badge: "Biyoloji • Hücre Bölünmeleri",
      title: "Mitoz vs Mayoz Kritik Farklar",
      bullets: [
        "Mitoz: 2n → 2n (2 özdeş hücre, büyüme ve onarım)",
        "Mayoz: 2n → n (4 farklı gamet hücresi, çeşitlilik)",
        "Tetrat, sinapsis ve krossing-over sadece Mayoz I'dedir",
        "Kromozom sayısı Mayoz I'de yarıya iner, II mitoz gibidir",
      ],
      palette: "emerald",
    },
  },
  {
    authorKey: "teacher_mat_yks",
    areaName: "YKS Matematik",
    title: "Fonksiyonlarda Grafik Okuma ve Dönüşüm Özeti",
    caption:
      "f(x + a) grafiği sola a birim, f(x) + a grafiği yukarı a birim öteler. f(-x) y eksenine göre, -f(x) ise x eksenine göre simetriktir. Bu 4 kural hem TYT hem AYT'de her yıl soru getirir!",
    postType: "micro",
    targetGrade: "11. Sınıf",
    daysAgo: 10,
    hour: 11,
    visual: {
      type: "card",
      badge: "TYT-AYT Matematik • Fonksiyonlar",
      title: "Fonksiyon Grafik Dönüşümleri",
      bullets: [
        "f(x - a) → Sağ tarafa a birim öteleme",
        "f(x) + a → Yukarı yönde a birim öteleme",
        "f(-x) → y eksenine göre simetri",
        "-f(x) → x eksenine göre simetri",
      ],
      palette: "indigo",
    },
  },

  // Private / Followers-Only Student & Parent Posts (10 posts, NEVER in Explore)
  {
    authorKey: "stu_arda",
    areaName: "LGS Matematik",
    title: "Bugünkü LGS deneme analizim",
    caption:
      "Bugün matematikten 17 doğru 2 yanlış yaptım, ikisi de birim çevirme dikkat hatasıymış. Hata defterime not aldım, yarın 15 yeni nesil karekök sorusuyla devam!",
    postType: "normal",
    targetGrade: "8. Sınıf",
    isDiscoverable: false,
    followersOnly: true,
    targetAudience: "followers",
    daysAgo: 1,
    hour: 19,
    visual: { type: "photo", photoKey: "math_desk" },
  },
  {
    authorKey: "stu_defne",
    areaName: "YKS Fizik",
    title: "AYT Elektrik ve Manyetizma tekrarları",
    caption:
      "Caner hocanın grafik özetinden sonra hız-zaman ve enerji sorularında sürem yarı yarıya düştü. Bugün 2 Pomodoro biyoloji + 1 TYT matematik denemesi hedefim var.",
    postType: "normal",
    targetGrade: "12. Sınıf",
    isDiscoverable: false,
    followersOnly: true,
    targetAudience: "followers",
    daysAgo: 2,
    hour: 20,
    visual: { type: "photo", photoKey: "classroom_graphs" },
  },
  {
    authorKey: "stu_ela",
    areaName: "Ortaokul Kodlama",
    title: "İlk algoritma ödevimi tamamladım!",
    caption:
      "6. sınıf kodlama dersinde kendi çarpım tablosu alıştırma oyunumu yaptım. Sıradaki hedefim Zigo'daki matematik oyununda rekorumu kırmak!",
    postType: "normal",
    targetGrade: "6. Sınıf",
    isDiscoverable: false,
    followersOnly: true,
    targetAudience: "followers",
    daysAgo: 3,
    hour: 17,
    visual: { type: "photo", photoKey: "coding_stem" },
  },
  {
    authorKey: "stu_emir",
    areaName: "TYT Türkçe",
    title: "25 paragraf + satranç molası",
    caption:
      "Sabah 25 paragrafı 21 dakikada 23 doğruyla bitirdim. Akşam satranç kulübünden sonra TYT Tarih özetlerine bakacağım.",
    postType: "normal",
    targetGrade: "11. Sınıf",
    isDiscoverable: false,
    followersOnly: true,
    targetAudience: "followers",
    daysAgo: 2,
    hour: 18,
    visual: { type: "photo", photoKey: "books_study" },
  },
  {
    authorKey: "stu_mert",
    areaName: "9. Sınıf Matematik",
    title: "9. sınıf mantık ve kümeler tekrarım",
    caption:
      "Kümelerde Ven şeması çizince tüm sözel sorular çok kolay çözüldü. Yarın Python döngü alıştırmalarına başlıyorum.",
    postType: "normal",
    targetGrade: "9. Sınıf",
    isDiscoverable: false,
    followersOnly: true,
    targetAudience: "followers",
    daysAgo: 4,
    hour: 19,
    visual: { type: "photo", photoKey: "coding_stem" },
  },
  {
    authorKey: "stu_eylul",
    areaName: "LGS Fen Bilimleri",
    title: "Evde pencere önü fotosentez gözlemi",
    caption:
      "Murat hocanın anlattığı bağımlı-bağımsız değişken deneyini evde iki küçük saksıyla gözlemledik, çok keyifliydi!",
    postType: "normal",
    targetGrade: "8. Sınıf",
    isDiscoverable: false,
    followersOnly: true,
    targetAudience: "followers",
    daysAgo: 3,
    hour: 16,
    visual: { type: "photo", photoKey: "science_lab" },
  },
  {
    authorKey: "stu_berat",
    areaName: "TYT Matematik",
    title: "Haftalık deneme hata defteri güncellemesi",
    caption:
      "Bu hafta çözdüğüm 3 TYT denemesindeki tüm yanlışları tek defterde topladım. En çok yüzde problemlerinde hız kazanmam gerekiyor.",
    postType: "normal",
    targetGrade: "12. Sınıf",
    isDiscoverable: false,
    followersOnly: true,
    targetAudience: "followers",
    daysAgo: 1,
    hour: 21,
    visual: { type: "photo", photoKey: "books_study" },
  },
  {
    authorKey: "par_hatice",
    areaName: "Veli: LGS Hazırlık Rehberi",
    title: "LGS sürecinde evdeki uyku ve ekran dengesi",
    caption:
      "Rehber öğretmenimizin önerisiyle hafta içi telefon ve ekran saatini 21:00'da bitirmeye başladık. Sabahları çok daha dinç uyanıyor, kıyaslama yapmadan sadece kendi gelişimini takip ediyoruz.",
    postType: "normal",
    targetGrade: "LGS Hazırlık",
    isDiscoverable: false,
    followersOnly: true,
    targetAudience: "followers",
    daysAgo: 2,
    hour: 21,
    visual: { type: "photo", photoKey: "reading_corner" },
  },
  {
    authorKey: "par_hasan",
    areaName: "Veli: YKS Hazırlık Rehberi",
    title: "Evde sessiz çalışma ortamı",
    caption:
      "YKS senesinde veli olarak en büyük desteğimiz sakin kalmak ve çocuğumuza güvendiğimizi hissettirmekmiş. Öğretmenlerimizle düzenli iletişimde kalmak çok rahatlattı.",
    postType: "normal",
    targetGrade: "YKS / TYT / AYT Hazırlık",
    isDiscoverable: false,
    followersOnly: true,
    targetAudience: "followers",
    daysAgo: 4,
    hour: 20,
    visual: { type: "photo", photoKey: "reading_corner" },
  },
  {
    authorKey: "par_sevgi",
    areaName: "Veli: Öğrenme Rutini",
    title: "Akşam 20 dakikalık aile okuma saati",
    caption:
      "Televizyonu kapatıp hep birlikte 20 dakika kitap okuduğumuzda çocuğun okuma hızı ve dikkati birkaç haftada gözle görülür şekilde arttı.",
    postType: "normal",
    targetGrade: "8. Sınıf",
    isDiscoverable: false,
    followersOnly: true,
    targetAudience: "followers",
    daysAgo: 5,
    hour: 20,
    visual: { type: "photo", photoKey: "reading_corner" },
  },

  // ── 28 New Diverse Posts Using Comparison, Formula, Timeline & Quote-Tip Templates ──
  {
    authorKey: "teacher_mat_lgs",
    areaName: "LGS Matematik",
    title: "Özel Dik Üçgenler Formül Kartı",
    caption:
      "LGS Geometri ve Pisagor sorularında 3-4-5, 5-12-13, 8-15-17 ve 7-24-25 katlarını görür görmez tanımak size soru başına 40 saniye kazandırır!",
    postType: "micro",
    targetGrade: "8. Sınıf",
    daysAgo: 0,
    hour: 9,
    visual: {
      type: "formula",
      badge: "LGS Geometri • Pisagor",
      title: "Sınavda En Çok Çıkan Özel Dik Üçgenler",
      formulas: [
        { label: "3 - 4 - 5 Üçgeni ve Katları", expr: "3k - 4k - 5k  (6-8-10, 9-12-15)" },
        { label: "5 - 12 - 13 Üçgeni", expr: "5k - 12k - 13k  (10-24-26)" },
        { label: "8 - 15 - 17 ve 7 - 24 - 25", expr: "a² + b² = c²  (Hipotenüs = c)" },
        { label: "İkizkenar Dik Üçgen (45°-45°-90°)", expr: "a - a - a√2" },
      ],
      note: "Hipotenüs her zaman 90° karşısındaki en uzun kenardır!",
      palette: "indigo",
    },
  },
  {
    authorKey: "teacher_fizik",
    areaName: "YKS Fizik",
    title: "TYT-AYT Fizik: İş, Güç ve Enerji Formül Özeti",
    caption:
      "Mekanik sorularında enerji korunumunu (İlk Enerji + Yapılan İş = Son Enerji) kurduğunuzda sürtünmeli yüzeylerde bile tek denklemle sonuca ulaşırsınız.",
    postType: "micro",
    targetGrade: "11. Sınıf",
    daysAgo: 1,
    hour: 12,
    visual: {
      type: "formula",
      badge: "TYT-AYT Fizik • Mekanik",
      title: "İş, Güç ve Enerji Formül Kartı",
      formulas: [
        { label: "Yapılan İş (Joule)", expr: "W = F · Δx · cos(θ)" },
        { label: "Kinetik & Potansiyel Enerji", expr: "Ek = ½mv²   |   Ep = m·g·h" },
        { label: "Mekanik Güç (Watt)", expr: "P = W / t = F · v" },
        { label: "Enerji Korunumu", expr: "E_ilk ± W_sürtünme = E_son" },
      ],
      note: "Kuvvet harekete dik ise yapılan iş sıfırdır (W = 0)!",
      palette: "sky",
    },
  },
  {
    authorKey: "teacher_kimya",
    areaName: "YKS Kimya",
    title: "İdeal Gaz Yasaları Tek Kartta",
    caption:
      "P·V = n·R·T denkleminde sabit olanları kapatarak Boyle, Charles ve Gay-Lussac yasalarının tamamını ezbersiz çıkarabilirsiniz. Sıcaklığı mutlaka Kelvin'e (t°C + 273) çevirin!",
    postType: "micro",
    targetGrade: "11. Sınıf",
    daysAgo: 1,
    hour: 15,
    visual: {
      type: "formula",
      badge: "AYT Kimya • Gazlar",
      title: "İdeal Gaz Denklemi & Dönüşümler",
      formulas: [
        { label: "İdeal Gaz Denklemi", expr: "P · V = n · R · T" },
        { label: "Mutlak Sıcaklık (Kelvin)", expr: "T(K) = t(°C) + 273" },
        { label: "R Sabiti Seçimi", expr: "R = 22,4 / 273  veya  0,082" },
        { label: "Basınç-Yoğunluk İlişkisi", expr: "P · MA = d · R · T" },
      ],
      note: "Gaz sorularında sıcaklığı asla °C olarak bırakma!",
      palette: "teal",
    },
  },
  {
    authorKey: "teacher_mat_yks",
    areaName: "AYT Matematik",
    title: "Türev Alma Kuralları Hızlı Başvuru Kartı",
    caption:
      "Bileşke fonksiyon türevinde (zincir kuralı) dıştan içe doğru türev alıp iç fonksiyonun türevini çarpmayı unutmayın.",
    postType: "micro",
    targetGrade: "12. Sınıf",
    daysAgo: 2,
    hour: 14,
    visual: {
      type: "formula",
      badge: "AYT Matematik • Türev",
      title: "Temel Türev Alma Kuralları",
      formulas: [
        { label: "Kuvvet Kuralı", expr: "d/dx (xⁿ) = n · xⁿ⁻¹" },
        { label: "Çarpımın Türevi", expr: "(f · g)' = f'·g + f·g'" },
        { label: "Bölümün Türevi", expr: "(f / g)' = (f'·g - f·g') / g²" },
        { label: "Zincir (Bileşke) Kuralı", expr: "[f(g(x))]' = f'(g(x)) · g'(x)" },
      ],
      note: "Teğetin eğimi = o noktadaki 1. türev değeridir!",
      palette: "violet",
    },
  },
  {
    authorKey: "plat_soruanaliz",
    areaName: "YKS Genel Hazırlık",
    title: "TYT vs AYT: İki Oturum Arasındaki Temel Farklar",
    caption:
      "TYT okuduğunu anlama, hız ve temel yorum becerisini ölçerken; AYT doğrudan alan bilgisi ve derin akademik hakimiyet ister. İkisine de aynı yöntemle değil, oturumun doğasına uygun çalışın.",
    postType: "normal",
    targetGrade: "YKS / TYT / AYT Hazırlık",
    daysAgo: 0,
    hour: 13,
    visual: {
      type: "comparison",
      badge: "YKS Rehber • Karşılaştırma",
      title: "TYT vs AYT Çalışma Stratejisi",
      leftTitle: "TYT (%40 Etki)",
      leftItems: [
        "9-10. sınıf temel konular",
        "Hız ve zaman baskısı yüksek",
        "Paragraf + Problem belirleyici",
        "Süreli deneme ile hızlan",
      ],
      rightTitle: "AYT (%60 Etki)",
      rightItems: [
        "11-12. sınıf derin alan bilgisi",
        "Bilgi eksikliği direkt eler",
        "Konu + özgün soru sentezi",
        "Kavram haritası ile pekiştir",
      ],
      palette: "indigo",
    },
  },
  {
    authorKey: "teacher_biyoloji",
    areaName: "AYT Biyoloji",
    title: "Fotosentez vs Oksijenli Solunum Karşılaştırması",
    caption:
      "AYT Biyoloji'de enerji dönüşümleri ünitesinin kalbi bu iki tepkimeyi nerede, hangi şartta gerçekleştiğini bilerek karşılaştırmaktır.",
    postType: "micro",
    targetGrade: "12. Sınıf",
    daysAgo: 2,
    hour: 11,
    visual: {
      type: "comparison",
      badge: "AYT Biyoloji • Enerji",
      title: "Fotosentez vs Oksijenli Solunum",
      leftTitle: "FOTOSENTEZ",
      leftItems: [
        "Kloroplastta (ışık varlığında)",
        "CO₂ + H₂O tüketilir",
        "Besin (glikoz) + O₂ üretilir",
        "Anabolik (yapım) tepkimedir",
      ],
      rightTitle: "OKSİJENLİ SOLUNUM",
      rightItems: [
        "Sitoplazma + Mitokondride",
        "Gece-gündüz kesintisiz sürer",
        "Glikoz + O₂ tüketilir, ATP üretilir",
        "Katabolik (yıkım) tepkimedir",
      ],
      palette: "emerald",
    },
  },
  {
    authorKey: "teacher_pdr",
    areaName: "Çalışma Teknikleri",
    title: "Aktif Öğrenme vs Pasif Tekrar: Hangisi Kalıcı?",
    caption:
      "Sadece konu anlatım videosu izleyip altını çizmek pasif tekrardır ve 48 saatte %70 unutulur. Kendi cümlelerinle özet çıkarıp soru çözmek ise kalıcılığı 3 katına çıkarır.",
    postType: "micro",
    targetGrade: "Hepsi (Tüm Sınıflar)",
    daysAgo: 1,
    hour: 18,
    visual: {
      type: "comparison",
      badge: "Verimli Çalışma • Bilimsel",
      title: "Pasif Tekrar vs Aktif Öğrenme",
      leftTitle: "PASİF (Düşük Verim)",
      leftItems: [
        "Sadece video izleyip geçmek",
        "Tüm kitabın altını çizmek",
        "Çözüme bakıp 'anladım' demek",
        "Plansız saatlerce masa başı",
      ],
      rightTitle: "AKTİF (Yüksek Verim)",
      rightItems: [
        "Feynman tekniğiyle sesli anlat",
        "Yanlışları hata defterine yaz",
        "Aralıklı tekrar (1-3-7. gün)",
        "25+5 Pomodoro ile tam odak",
      ],
      palette: "rose",
    },
  },
  {
    authorKey: "teacher_turkce",
    areaName: "LGS Türkçe",
    title: "Fiilimsiler (Eylemsiler): İsim-Fiil, Sıfat-Fiil, Zarf-Fiil",
    caption:
      "Fiilimsi eklerini ezberledikten sonra mutlaka 'ek alan sözcük cümlede hangi görevde kullanılmış' diye bakın. Kalıcı adlarla (dolma, kazma, giyecek) karıştırmayın!",
    postType: "micro",
    targetGrade: "8. Sınıf",
    daysAgo: 3,
    hour: 10,
    visual: {
      type: "comparison",
      badge: "LGS Türkçe • Dil Bilgisi",
      title: "Fiilimsiler vs Kalıcı İsim Ayrımı",
      leftTitle: "FİİLİMSİ (Eylemsi)",
      leftItems: [
        "Olumsuzluk (-ma/-me) alabilir",
        "Eylem anlamını korur",
        "İsim-fiil: -ma, -ış, -mak",
        "Sıfat-fiil: -an, -ası, -mez, -ar",
      ],
      rightTitle: "KALICI İSİM",
      rightItems: [
        "Olumsuzluk eki alamaz",
        "Bir nesne/kavram adı olmuştur",
        "Örn: 'Sarma', 'dolma', 'çakmak'",
        "Cümlede yan cümlecik kurmaz",
      ],
      palette: "amber",
    },
  },
  {
    authorKey: "teacher_tarih",
    areaName: "LGS İnkılap Tarihi",
    title: "LGS & YKS Tarih: Kongreler ve TBMM Yol Haritası",
    caption:
      "Milli Mücadele'nin örgütlenme dönemini tek bir zaman akışında görerek kongrelerin kararlarını birbiriyle karıştırmadan öğrenebilirsiniz.",
    postType: "normal",
    targetGrade: "8. Sınıf",
    daysAgo: 2,
    hour: 13,
    visual: {
      type: "timeline",
      badge: "Tarih • Kronoloji Akışı",
      title: "Milli Mücadele Örgütlenme Adımları",
      steps: [
        { stepTitle: "Havza & Amasya (Mayıs-Haziran 1919)", desc: "Milli bilinci uyandırma ve mücadelenin yöntemini ilan etme" },
        { stepTitle: "Erzurum Kongresi (Temmuz 1919)", desc: "Toplanışça bölgesel, aldığı kararlarca ulusal ilk kongre" },
        { stepTitle: "Sivas Kongresi (Eylül 1919)", desc: "Tüm cemiyetler tek çatı altında toplandı, manda reddedildi" },
        { stepTitle: "TBMM'nin Açılışı (23 Nisan 1920)", desc: "Milli egemenliğe dayalı yeni Türk devletinin temeli atıldı" },
      ],
      palette: "rose",
    },
  },
  {
    authorKey: "inst_cankaya",
    areaName: "YKS Deneme Koçluğu",
    title: "Her Denemeden Sonra Uygulanacak 4 Adımlı Analiz Döngüsü",
    caption:
      "Deneme çözmek tek başına net artırmaz; neti artıran şey deneme sonrası yaptığınız 30 dakikalık hata analizidir.",
    postType: "normal",
    targetGrade: "YKS / TYT / AYT Hazırlık",
    daysAgo: 0,
    hour: 16,
    visual: {
      type: "timeline",
      badge: "Çankaya Akademi • Yol Haritası",
      title: "Deneme Sonrası 4 Adımlı Analiz Döngüsü",
      steps: [
        { stepTitle: "1. Sıcak Kontrol (İlk 15 dk)", desc: "Boş ve yanlışları işaretle, çözümlere bakmadan tekrar dene" },
        { stepTitle: "2. Hata Etiketleme", desc: "Her yanlışı 'Bilgi / Dikkat / Süre' kategorisine ayır" },
        { stepTitle: "3. Hata Defterine Kayıt", desc: "Kök nedeni 1 cümleyle yaz, hafta sonu tekrar çöz" },
        { stepTitle: "4. Mikro Telafi Testi", desc: "En çok yanlış çıkan 2 konudan 20'şer pekiştirme sorusu çöz" },
      ],
      palette: "teal",
    },
  },
  {
    authorKey: "inst_nilufer",
    areaName: "LGS Çalışma Programı Koçluğu",
    title: "LGS Son Aylarda Haftalık İlerleme Planı",
    caption:
      "Konular bittikten sonra panik yapmak yerine haftalık dengeyi 4 net adıma bölerek ilerlemek hem veliyi hem öğrenciyi rahatlatır.",
    postType: "normal",
    targetGrade: "LGS Hazırlık",
    daysAgo: 3,
    hour: 11,
    visual: {
      type: "timeline",
      badge: "Nilüfer Etüt • LGS Yol Haritası",
      title: "LGS Haftalık İdeal Çalışma Döngüsü",
      steps: [
        { stepTitle: "Pazartesi - Salı: Eksik Konu Kapatma", desc: "Geçen haftanın denemesinde çıkan eksik kazanımları çalış" },
        { stepTitle: "Çarşamba - Perşembe: Yeni Nesil Pratik", desc: "Süreli paragraf + beceri temelli matematik/fen setleri" },
        { stepTitle: "Cuma: Hata Defteri Tekrarı", desc: "Biriken yanlış soruları kapatarak tekrar çöz" },
        { stepTitle: "Cumartesi: Tam Süreli Genel Deneme", desc: "09:30'da gerçek sınav saatinde oturum provası yap" },
      ],
      palette: "indigo",
    },
  },
  {
    authorKey: "teacher_pdr",
    areaName: "Sınav Stresi Yönetimi",
    title: "Uzun Sorulardan Korkmayın: İpucu Oranı Daha Yüksektir",
    caption:
      "Öğrencilerin %70'i yarım sayfalık yeni nesil soruları görünce okumadan geçiyor. Oysa metin uzadıkça sorunun verdiği ipucu ve yönlendirme artar!",
    postType: "micro",
    targetGrade: "Hepsi (Tüm Sınıflar)",
    daysAgo: 1,
    hour: 9,
    visual: {
      type: "quote_tip",
      badge: "Sınav Psikolojisi • Gerçek",
      bigStat: "%70",
      statLabel: "Uzun sorular daha fazla ipucu taşır",
      quote: "Uzun metinli yeni nesil sorulardan korkma; aradığın cevabın anahtarı genellikle o hikayenin içinde gizlidir.",
      footer: "Deniz Aydın • PDR & Sınav Koçu",
      palette: "rose",
    },
  },
  {
    authorKey: "pub_prizma",
    areaName: "TYT Matematik",
    title: "25+5 Pomodoro Tekniği ile Odak Süreni İkiye Katla",
    caption:
      "Kesintisiz 2 saat masa başında oturup verim alamamak yerine 25 dakika tam odak + 5 dakika mola döngüsüyle günde 6 blokta çok daha fazla soru çözersin.",
    postType: "micro",
    targetGrade: "YKS / TYT / AYT Hazırlık",
    daysAgo: 2,
    hour: 17,
    visual: {
      type: "quote_tip",
      badge: "Odak & Verimlilik • Pomodoro",
      bigStat: "25+5",
      statLabel: "Dakikalık tam odak çalışma bloğu",
      quote: "45 dakikalık dağınık çalışmadansa telefonu başka odaya bırakıp yapılan 25 dakikalık saf odaklanma 2 kat verim sağlar.",
      footer: "Prizma Akademi Yayıncılık",
      palette: "amber",
    },
  },
  {
    authorKey: "plat_soruanaliz",
    areaName: "LGS Soru Çözüm Stratejileri",
    title: "90 Saniye Kuralı: Sınavda Zamanı Yönet",
    caption:
      "Bir soruda 90 saniyeden uzun süre ilerleyemiyorsan soruyu işaretle ve geç. İlk turu zamanında bitirmek sınav psikolojisini tamamen lehine çevirir.",
    postType: "micro",
    targetGrade: "LGS Hazırlık",
    daysAgo: 3,
    hour: 14,
    visual: {
      type: "quote_tip",
      badge: "Zaman Yönetimi • Altın Kural",
      bigStat: "90 sn",
      statLabel: "Tek soruda maksimum ilk tur süresi",
      quote: "Hiçbir soru diğerinden daha değerli değildir. Zor soruda inatlaşmak yerine tur atıp garanti netleri topla.",
      footer: "SoruAnaliz Dijital Akademi",
      palette: "violet",
    },
  },
  {
    authorKey: "teacher_ingilizce",
    areaName: "İngilizce Temel Seviye",
    title: "Günde Sadece 15 Dakika İngilizce Okuma & Dinleme",
    caption:
      "Haftada bir gün 3 saat çalışmak yerine her gün 15 dakika seviyenize uygun İngilizce hikaye okuyup dinlemek dil refleksini çok hızlı geliştirir.",
    postType: "micro",
    targetGrade: "7. Sınıf",
    daysAgo: 4,
    hour: 12,
    visual: {
      type: "quote_tip",
      badge: "Dil Öğrenme • Tutarlılık",
      bigStat: "15 dk",
      statLabel: "Günlük düzenli İngilizce maruziyeti",
      quote: "Dil bir ezber dersi değil, alışkanlıktır. Her gün 15 dakika sesli okuma + 5 yeni kelime cümlesi mucize yaratır.",
      footer: "Melis Korkmaz • İngilizce Öğretmeni",
      palette: "sky",
    },
  },
  {
    authorKey: "teacher_cografya",
    areaName: "YKS Coğrafya",
    title: "Türkiye İklim Tipleri ve Bitki Örtüsü Özeti",
    caption:
      "Akdeniz'de Maki, Karadeniz'de Orman, İç Anadolu'da Bozkır ve Erzurum-Kars'ta Çayır bitki örtüsü hakimdir. Yağış rejimi grafiklerini mutlaka kıyaslayın.",
    postType: "micro",
    targetGrade: "9. Sınıf",
    daysAgo: 4,
    hour: 16,
    visual: {
      type: "card",
      badge: "TYT Coğrafya • İklim",
      title: "Türkiye'de 4 Ana İklim & Bitki Örtüsü",
      bullets: [
        "Karadeniz: Her mevsim yağışlı • Bitki örtüsü Orman",
        "Akdeniz: Yaz kurak, kış ılık/yağışlı • Maki & Kızılçam",
        "Ilıman Karasal: İlkbahar yağışlı • Bozkır (Step)",
        "Sert Karasal (Erzurum-Kars): Yaz yağışlı • Alpin Çayır",
      ],
      palette: "emerald",
    },
  },
  {
    authorKey: "teacher_edebiyat",
    areaName: "YKS Edebiyat",
    title: "Şiir Bilgisi: Redif ve Kafiye Farkı Nasıl Bulunur?",
    caption:
      "Önce dize sonlarındaki aynı görevdeki ekleri veya kelimeleri ayırın (o Redif'tir), kalan köklerdeki ses benzerliği ise Kafiye'dir!",
    postType: "micro",
    targetGrade: "11. Sınıf",
    daysAgo: 5,
    hour: 11,
    visual: {
      type: "comparison",
      badge: "AYT Edebiyat • Şiir Bilgisi",
      title: "Redif mi Kafiye mi? 2 Adımda Bul",
      leftTitle: "REDİF (Görev Birliği)",
      leftItems: [
        "Aynı görevdeki ek veya kelimeler",
        "Önce redif bulunur ve ayrılır",
        "Yazılış ve anlam/görev aynıdır",
        "Örn: 'gel-di' / 'bil-di' (-di redif)",
      ],
      rightTitle: "KAFİYE (Ses Benzerliği)",
      rightItems: [
        "Rediften sonra kalan ses benzerliği",
        "1 ses: Yarım, 2 ses: Tam kafiye",
        "3+ ses: Zengin kafiye",
        "Anlam ve görev aynı olmak zorunda değil",
      ],
      palette: "amber",
    },
  },
  {
    authorKey: "teacher_sinif",
    areaName: "1-4. Sınıf Türkçe",
    title: "İlkokulda Okuma Sevgisi Kazandıran 3 Ev Etkinliği",
    caption:
      "Okumayı ödev olmaktan çıkarıp keyfe dönüştürmek için çocuğunuzun kendi kitabını seçmesine izin verin ve akşam 15 dakika birlikte okuyun.",
    postType: "normal",
    targetGrade: "2. Sınıf",
    daysAgo: 5,
    hour: 18,
    visual: {
      type: "timeline",
      badge: "İlkokul Rehberi • Okuma",
      title: "Okuma Alışkanlığı Kazandıran 4 Adım",
      steps: [
        { stepTitle: "1. Kendi Kitabını Seçsin", desc: "İlgi duyduğu konuyu seçen çocuk 3 kat daha istekli okur" },
        { stepTitle: "2. Görünür Okuma Köşesi", desc: "Evin aydınlık bir köşesinde küçük bir kitaplık oluşturun" },
        { stepTitle: "3. Birlikte Sesli Okuma", desc: "Sayfaları sırayla sesli okuyup karakterleri canlandırın" },
        { stepTitle: "4. Sohbet Etme", desc: "'En sevdiğin sahne hangisiydi?' sorusuyla anlamayı pekiştirin" },
      ],
      palette: "amber",
    },
  },
  {
    authorKey: "teacher_bilisim",
    areaName: "Yapay Zeka",
    title: "Öğrenciler İçin Doğru Yapay Zeka Kullanımı",
    caption:
      "Yapay zekayı doğrudan ödev yaptırmak için değil, anlamadığınız bir konuyu 'Bana 8. sınıf seviyesinde örneklerle anlat ve 3 soru sor' diyerek kişisel tutor gibi kullanın!",
    postType: "micro",
    targetGrade: "10. Sınıf",
    daysAgo: 0,
    hour: 14,
    visual: {
      type: "comparison",
      badge: "Dijital Okuryazarlık • YZ",
      title: "Yapay Zeka Kullanımında Doğru vs Yanlış",
      leftTitle: "YANLIŞ KULLANIM",
      leftItems: [
        "Ödevi kopyala-yapıştır yaptırmak",
        "Çözümü okumadan cevabı almak",
        "Kaynak doğrulaması yapmamak",
        "Kendi düşünme sürecini atlamak",
      ],
      rightTitle: "DOĞRU KULLANIM",
      rightItems: [
        "Anlamadığın adımı sordurmak",
        "Ek alıştırma sorusu üretmek",
        "Kendi çözümünü kontrol ettirmek",
        "Farklı bakış açıları istemek",
      ],
      palette: "sky",
    },
  },
  {
    authorKey: "inst_kadikoy",
    areaName: "LGS Fen Bilimleri",
    title: "DNA ve Genetik Kod: Nükleotid-Gen-Kromozom Sıralaması",
    caption:
      "Büyükten küçüğe 'KediGeni' (Kromozom > DNA > Gen > Nükleotid) kodlamasını unutmayın! Adenin karşısına Timin, Guanin karşısına Sitozin gelir.",
    postType: "micro",
    targetGrade: "8. Sınıf",
    daysAgo: 4,
    hour: 15,
    visual: {
      type: "formula",
      badge: "8. Sınıf Fen • DNA & Genetik",
      title: "DNA Yapısı ve Eşlenme Kuralları",
      formulas: [
        { label: "Büyükten Küçüğe Sıralama", expr: "Kromozom > DNA > Gen > Nükleotid" },
        { label: "Organik Baz Eşleşmesi", expr: "A = T (2'li bağ)  |  G ≡ C (3'lü bağ)" },
        { label: "Bir Nükleotidin Yapısı", expr: "Fosfat + Deoksiriboz Şekeri + Baz" },
        { label: "Toplam Sayı Eşitliği", expr: "Nükleotid = Şeker = Fosfat = Baz" },
      ],
      note: "DNA kendini eşlerken 2 yeni DNA oluşur; kalıtsal yapı korunur!",
      palette: "emerald",
    },
  },
  {
    authorKey: "inst_karsiyaka",
    areaName: "1-4. Sınıf Fen Bilimleri",
    title: "İlkokul ve Ortaokulda Doğa Gözlemi & Bilim Şenliği",
    caption:
      "Karşıyaka kampüsümüzde öğrencilerimiz güneş enerjili minik araçlar ve su arıtma düzenekleri tasarlayarak bilimsel yöntemi yaşayarak öğrendi.",
    postType: "normal",
    targetGrade: "5. Sınıf",
    daysAgo: 6,
    hour: 11,
    visual: { type: "photo", photoKey: "science_lab" },
  },
  {
    authorKey: "inst_kayseri",
    areaName: "TYT Matematik",
    title: "TYT Matematikte İlk 12 Soru Neden Kritik?",
    caption:
      "Temel kavramlar, tek-çift sayılar, bölme-bölünebilme, üslü ve köklü sayılardan oluşan ilk 12 soruyu 12-14 dakikada hatasız geçmek tüm sınavın özgüvenini belirler.",
    postType: "micro",
    targetGrade: "YKS / TYT / AYT Hazırlık",
    daysAgo: 3,
    hour: 18,
    visual: {
      type: "quote_tip",
      badge: "Erciyes YKS • Hız Stratejisi",
      bigStat: "12/12",
      statLabel: "İlk 12 soruda tam isabet hedefi",
      quote: "TYT Matematikte ilk 12 temel soruyu 15 dakikanın altında hatasız geçmek, problemlere en az 45 dakika kazandırır.",
      footer: "Erciyes YKS Kamp ve Koçluk",
      palette: "indigo",
    },
  },
  {
    authorKey: "plat_kodlab",
    areaName: "Lise Kodlama",
    title: "Veri Yapılarına Giriş: Liste, Sözlük ve Küme Ne Zaman Kullanılır?",
    caption:
      "Python'da sıralı veriler için List, anahtar-değer eşleşmeleri için Dictionary, benzersiz elemanlar için Set kullanmak kodunuzu hem temiz hem çok hızlı yapar.",
    postType: "micro",
    targetGrade: "10. Sınıf",
    daysAgo: 5,
    hour: 16,
    visual: {
      type: "formula",
      badge: "Python • Veri Yapıları",
      title: "Python Temel Veri Yapıları Özeti",
      formulas: [
        { label: "List (Sıralı, Değiştirilebilir)", expr: "notlar = [85, 92, 78]" },
        { label: "Dict (Anahtar-Değer)", expr: "ogrenci = {'ad': 'Arda', 'sinif': 8}" },
        { label: "Set (Benzersiz Elemanlar)", expr: "benzersiz = {1, 2, 3}" },
        { label: "Tuple (Değiştirilemez)", expr: "koordinat = (41.0, 29.0)" },
      ],
      note: "Arama hızı için Set ve Dict (O(1)) listeye göre çok hızlıdır!",
      palette: "sky",
    },
  },
  {
    authorKey: "plat_dilkoprusu",
    areaName: "Dil Öğrenme",
    title: "İngilizcede En Çok Karıştırılan Tense Farkı: Present Perfect vs Past Simple",
    caption:
      "Eylem geçmişte belirli bir zamanda (yesterday, in 2022, two days ago) bittiyse Past Simple; etkisi devam ediyorsa veya zamanı belirsizse Present Perfect kullanın.",
    postType: "micro",
    targetGrade: "9. Sınıf",
    daysAgo: 6,
    hour: 14,
    visual: {
      type: "comparison",
      badge: "İngilizce Dil Bilgisi",
      title: "Past Simple vs Present Perfect",
      leftTitle: "PAST SIMPLE (V2)",
      leftItems: [
        "Belirli bitmiş zaman (yesterday)",
        "Geçmişte başladı ve bitti",
        "Soru/Olumsuz: did / didn't + V1",
        "Örn: I finished it 2 hours ago.",
      ],
      rightTitle: "PRESENT PERFECT (have/has V3)",
      rightItems: [
        "Zaman belirtilmez (already, yet)",
        "Deneyim veya süregelen etki",
        "since / for ile süre bildirir",
        "Örn: I have just finished it.",
      ],
      palette: "teal",
    },
  },
  {
    authorKey: "pub_anadolu",
    areaName: "LGS Türkçe",
    title: "Cümlenin Ögeleri: Önce Yüklem, Sonra Özne!",
    caption:
      "Cümlenin ögelerini bulurken 'YÖN' sırasını izleyin: 1) Yüklem, 2) Özne, 3) Nesne, 4) Tümleçler. Tamlamaları ve fiilimsi gruplarını asla bölmeyin!",
    postType: "micro",
    targetGrade: "8. Sınıf",
    daysAgo: 4,
    hour: 13,
    visual: {
      type: "timeline",
      badge: "Anadolu Yayınları • Dil Bilgisi",
      title: "Cümlenin Ögelerini Bulmada YÖN Sırası",
      steps: [
        { stepTitle: "1. Yüklemi Bul", desc: "Cümlenin yargı bildiren temel direğini doğru belirle" },
        { stepTitle: "2. Özneyi Bul (Kim? / Ne?)", desc: "Yükleme 'kim/ne' sorusunu sor; belirtisiz nesneyle karıştırma" },
        { stepTitle: "3. Nesneyi Bul (Neyi? / Kimi?)", desc: "Belirtili (-i) ve belirtisiz nesneyi tespit et" },
        { stepTitle: "4. Tümleçleri Ayır", desc: "Yer tamlayıcısı (-e/-de/-den) ve zarf tümlecini (Nasıl? Ne zaman?) bul" },
      ],
      palette: "amber",
    },
  },
  {
    authorKey: "pub_okyanus_otesi",
    areaName: "Kitap ve Okuma",
    title: "Ortaokul Öğrencileri İçin Aylık Okuma Hedefi",
    caption:
      "Her ay farklı türlerden (bilim-kurgu, tarih, biyografi, macera) en az 2 kitap okumak hem sözel mantık hızını hem de yazma becerisini geliştirir.",
    postType: "normal",
    targetGrade: "6. Sınıf",
    daysAgo: 7,
    hour: 16,
    visual: { type: "photo", photoKey: "books_study" },
  },
  {
    authorKey: "pub_kuzey",
    areaName: "YKS Biyoloji",
    title: "TYT Biyoloji: Canlıların Ortak Özellikleri & Temel Bileşenler",
    caption:
      "Her yıl TYT'de mutlaka 1-2 soru getiren Temel Bileşenler ünitesinde Karbonhidrat, Yağ, Protein ve Enzimlerin görevlerini karşılaştırmalı tabloyla tekrar edin.",
    postType: "micro",
    targetGrade: "9. Sınıf",
    daysAgo: 7,
    hour: 12,
    visual: {
      type: "card",
      badge: "Kuzey Yıldızı • TYT Biyoloji",
      title: "Organik Bileşenlerin Enerji & Yapı Sırası",
      bullets: [
        "Enerji kullanım sırası: Karbonhidrat → Yağ → Protein",
        "1 gramda en çok enerji veren: Yağlar (Lipitler)",
        "Yapıya en çok katılan & düzenleyici: Proteinler",
        "Enzimler tepkimeyi hızlandırır, aktivasyon enerjisini düşürür",
      ],
      palette: "emerald",
    },
  },
  {
    authorKey: "stu_zeynep_s",
    areaName: "7. Sınıf Matematik",
    title: "7. sınıf rasyonel sayılar tekrar notlarım",
    caption:
      "Bugün payda eşitleme ve çok adımlı rasyonel sayı işlemlerinden 30 soru çözdüm, neredeyse hiç işlem hatam kalmadı!",
    postType: "normal",
    targetGrade: "7. Sınıf",
    isDiscoverable: false,
    followersOnly: true,
    targetAudience: "followers",
    daysAgo: 2,
    hour: 17,
    visual: { type: "photo", photoKey: "math_desk" },
  },

  // ── +26 Topic-Matched Posts (Unique Photos + Custom Diagrams) ──────────────
  {
    authorKey: "teacher_fizik",
    areaName: "YKS Fizik",
    title: "Optik: Işığın Kırılması ve Prizmada Renklerine Ayrılması",
    caption:
      "Beyaz ışık cam prizmadan geçerken en az kırmızı, en çok mor ışık kırılır. İnce kenarlı mercek ışığı asal eksende toplarken, kalın kenarlı mercek dağıtır.",
    postType: "normal",
    targetGrade: "10. Sınıf",
    daysAgo: 0,
    hour: 10,
    visual: { type: "photo", photoKey: "physics_optics" },
  },
  {
    authorKey: "teacher_kimya",
    areaName: "YKS Kimya",
    title: "Kimyasal Bağlar ve Molekül Geometrisi",
    caption:
      "İyonik bağ elektron alışverişiyle metal-ametal arasında, kovalent bağ ise elektron ortaklaşmasıyla ametaller arasında kurulur. VSEPR gösterimini 3 boyutlu modellerle somutlaştırın!",
    postType: "normal",
    targetGrade: "9. Sınıf",
    daysAgo: 0,
    hour: 11,
    visual: { type: "photo", photoKey: "chemistry_lab" },
  },
  {
    authorKey: "teacher_geometri",
    areaName: "AYT Matematik",
    title: "Katı Cisimler: Silindir, Koni ve Piramit Hacim İlişkisi",
    caption:
      "Taban yarıçapı ve yüksekliği eşit olan koninin hacmi silindirin tam 1/3'üdür (V_koni = πr²h / 3). Aynı kural piramit ve prizma arasında da geçerlidir!",
    postType: "normal",
    targetGrade: "11. Sınıf",
    daysAgo: 0,
    hour: 14,
    visual: { type: "photo", photoKey: "geometry_solids" },
  },
  {
    authorKey: "teacher_biyoloji",
    areaName: "YKS Biyoloji",
    title: "Mikroskopta Bitki Hücresi ve Kloroplast Gözlemi",
    caption:
      "Bitki hücrelerinde hücre çeperi, merkezi koful ve kloroplast bulunur; sentrozom ise bulunmaz. Laboratuvarda soğan zarı ve yaprak kesitini inceleyerek farkları kalıcı öğrenin.",
    postType: "normal",
    targetGrade: "9. Sınıf",
    daysAgo: 1,
    hour: 10,
    visual: { type: "photo", photoKey: "biology_microscope" },
  },
  {
    authorKey: "teacher_cografya",
    areaName: "YKS Coğrafya",
    title: "Anadolu ve Akdeniz Havzasında Coğrafi Konum & İklim",
    caption:
      "Harita üzerinde enlem-boylam etkisini ve yükseltinin sıcaklık üzerindeki rolünü okuyabilmek TYT Coğrafya sorularının yarısını çözdürür.",
    postType: "normal",
    targetGrade: "10. Sınıf",
    daysAgo: 1,
    hour: 15,
    visual: { type: "photo", photoKey: "history_map" },
  },
  {
    authorKey: "inst_cankaya",
    areaName: "Üniversite ve Tercih",
    title: "Sessiz Kütüphane Etütleriyle YKS Odak Kampı",
    caption:
      "Evde dikkat dağıtan etkenlerden uzaklaşıp kütüphane disiplininde 3 saat kesintisiz deneme + analiz yapmak sınav kondisyonunu hızla yükseltir.",
    postType: "normal",
    targetGrade: "YKS / TYT / AYT Hazırlık",
    daysAgo: 1,
    hour: 17,
    visual: { type: "photo", photoKey: "campus_library" },
  },
  {
    authorKey: "teacher_geometri",
    areaName: "LGS Matematik",
    title: "Pisagor Bağıntısı: 3-4-5 Dik Üçgen Diyagramı",
    caption:
      "Dik açının karşısındaki hipotenüs her zaman en uzun kenardır. 3-4-5 ve 5-12-13 üçgenlerini şekil üzerinde görerek hız kazanın.",
    postType: "micro",
    targetGrade: "8. Sınıf",
    daysAgo: 2,
    hour: 9,
    visual: {
      type: "diagram",
      badge: "Geometri • Diyagram",
      title: "Pisagor ve 3-4-5 Dik Üçgeni",
      diagramType: "triangle",
      subPoints: [
        "90° karşısındaki kenar hipotenüstür",
        "a² + b² = c² eşitliği sağlanır",
        "3k - 4k - 5k tüm katlarda geçerlidir",
      ],
      captionLine: "Dik üçgende iki kenar belliyse üçüncüyü kat oranıyla anında bul!",
      palette: "indigo",
    },
  },
  {
    authorKey: "teacher_mat_yks",
    areaName: "AYT Matematik",
    title: "Parabol Grafiği ve Tepe Noktası T(r, k) Analizi",
    caption:
      "İkinci dereceden f(x) = ax² + bx + c fonksiyonunun grafiği paraboldür. a > 0 ise kollar yukarı, r = -b/(2a) ise simetri eksenidir.",
    postType: "micro",
    targetGrade: "11. Sınıf",
    daysAgo: 2,
    hour: 13,
    visual: {
      type: "diagram",
      badge: "AYT Matematik • Parabol",
      title: "Parabolde Tepe Noktası ve Simetri",
      diagramType: "parabola",
      subPoints: [
        "Simetri ekseni: r = -b / 2a",
        "k = f(r) en büyük/küçük değerdir",
        "Δ > 0 ise x eksenini 2 noktada keser",
      ],
      captionLine: "Tepe noktası T(r, k) parabolün en kritik dönüm noktasıdır.",
      palette: "violet",
    },
  },
  {
    authorKey: "teacher_fizik",
    areaName: "YKS Fizik",
    title: "Hız-Zaman (v-t) Grafiğinde Alan ve Eğim Diyagramı",
    caption:
      "Hız-zaman grafiğinin eğimi ivmeyi verirken, zaman ekseniyle arasında kalan alan cismin yer değiştirmesini verir.",
    postType: "micro",
    targetGrade: "11. Sınıf",
    daysAgo: 2,
    hour: 16,
    visual: {
      type: "diagram",
      badge: "Fizik • Hareket Grafiği",
      title: "v-t Grafiğinde Alan & Eğim",
      diagramType: "velocity_graph",
      subPoints: [
        "Doğrunun eğimi = İvme (a = Δv / Δt)",
        "Alttaki alan = Yer değiştirme (Δx)",
        "t ekseni üstü (+), altı (-) yöndür",
      ],
      captionLine: "Tek bir v-t grafiğinden hem ivmeyi hem alınan yolu okuyabilirsin.",
      palette: "sky",
    },
  },
  {
    authorKey: "plat_lgs_kulubu",
    areaName: "LGS Fen Bilimleri",
    title: "DNA Çift Sarmal Yapısı ve Baz Eşleşmesi Diyagramı",
    caption:
      "Adenin her zaman Timin ile (2'li bağ), Guanin her zaman Sitozin ile (3'lü bağ) eşleşir. Bu yüzden DNA molekülünde A=T ve G=C eşitliği vardır.",
    postType: "micro",
    targetGrade: "8. Sınıf",
    daysAgo: 3,
    hour: 11,
    visual: {
      type: "diagram",
      badge: "LGS Fen • DNA Yapısı",
      title: "DNA Çift Sarmal & Baz Eşleşmesi",
      diagramType: "dna",
      subPoints: [
        "Adenin (A) ↔ Timin (T)",
        "Guanin (G) ↔ Sitozin (C)",
        "Toplam Nükleotid = Fosfat = Şeker",
      ],
      captionLine: "Nükleotid dizilimindeki farklılık canlılar arasındaki çeşitliliği sağlar.",
      palette: "emerald",
    },
  },
  {
    authorKey: "pub_bilgi_koprusu",
    areaName: "YKS Kimya",
    title: "Atom Modeli: Proton, Nötron ve Elektron Katmanları",
    caption:
      "Çekirdekte proton (+) ve nötron (0) bulunur; elektronlar (-) ise enerji katmanlarında hareket eder. Atom numarası = Proton sayısıdır.",
    postType: "micro",
    targetGrade: "9. Sınıf",
    daysAgo: 3,
    hour: 14,
    visual: {
      type: "diagram",
      badge: "Kimya • Atomun Yapısı",
      title: "Atom Çekirdeği ve Elektron Katmanları",
      diagramType: "atom",
      subPoints: [
        "Kütle Numarası = Proton + Nötron",
        "Nötr atomda Proton = Elektron",
        "Son katman değerlik elektronudur",
      ],
      captionLine: "Kimyasal özellik proton ve elektron sayısına, fiziksel özellik nötrona da bağlıdır.",
      palette: "teal",
    },
  },
  {
    authorKey: "teacher_fen",
    areaName: "LGS Fen Bilimleri",
    title: "Katı Basıncı Diyagramı: P = F / S İlişkisi",
    caption:
      "Ağırlık (F) arttıkça basınç artar; temas yüzeyi (S) arttıkça basınç azalır. Bıçak ağzının keskin olması yüzey alanını küçültüp basıncı artırmaya örnektir.",
    postType: "micro",
    targetGrade: "8. Sınıf",
    daysAgo: 3,
    hour: 17,
    visual: {
      type: "diagram",
      badge: "LGS Fen • Basınç",
      title: "Katı Basıncı: Kuvvet & Yüzey Alanı",
      diagramType: "pressure",
      subPoints: [
        "Kuvvet (F) ile doğru orantılıdır",
        "Yüzey alanı (S) ile ters orantılıdır",
        "Birimi Pascal (Pa = N/m²) olur",
      ],
      captionLine: "Yüzey alanı küçüldükçe aynı kuvvet daha büyük basınç uygular.",
      palette: "rose",
    },
  },
  {
    authorKey: "pub_bilgi_koprusu",
    areaName: "AYT Biyoloji",
    title: "Hücre Organelleri: Çekirdek, Mitokondri ve Kloroplast",
    caption:
      "Mitokondri hücrenin enerji santrali (ATP), kloroplast ise fotosentez merkezidir. Çift zarlı ve kendi DNA'sına sahip bu iki organel sıkça sorulur!",
    postType: "micro",
    targetGrade: "9. Sınıf",
    daysAgo: 4,
    hour: 12,
    visual: {
      type: "diagram",
      badge: "Biyoloji • Hücre Şeması",
      title: "Ökaryot Bitki Hücresi Organelleri",
      diagramType: "cell",
      subPoints: [
        "Çekirdek: Yönetim ve kalıtım merkezi",
        "Mitokondri: Oksijenli solunumla ATP",
        "Kloroplast: Işıkla besin sentezi",
      ],
      captionLine: "Ribozom zarsızdır ve tüm prokaryot-ökaryot hücrelerde ortaktır.",
      palette: "emerald",
    },
  },
  {
    authorKey: "teacher_pdr",
    areaName: "Çalışma Teknikleri",
    title: "Pomodoro Odak Halkası: 25 Dakika Tek Görev",
    caption:
      "Aynı anda birden fazla derse bakmak yerine 25 dakika boyunca tek bir hedefe (örneğin 20 paragraf sorusu) odaklanıp 5 dakika ayağa kalkıp dinlenin.",
    postType: "micro",
    targetGrade: "Hepsi (Tüm Sınıflar)",
    daysAgo: 4,
    hour: 15,
    visual: {
      type: "diagram",
      badge: "Odak Yönetimi • Zamanlayıcı",
      title: "25 Dakika Tek Görev Odak Döngüsü",
      diagramType: "pomodoro",
      subPoints: [
        "Bildirimleri kapat, tek hedef seç",
        "25 dk kesintisiz soru/konu çalış",
        "5 dk ekransız mola ver ve su iç",
      ],
      captionLine: "4 Pomodoro bloğundan sonra 20 dakikalık uzun mola zihni tazeler.",
      palette: "indigo",
    },
  },
  {
    authorKey: "teacher_felsefe",
    areaName: "YKS Felsefe",
    title: "TYT Felsefede Bilgi Felsefesi (Epistemoloji) Akımları",
    caption:
      "Rasyonalizm akılcılık (Descartes), Empirizm deneycilik (John Locke), Kritisizm ise hem akıl hem deney (Kant) demektir. Kavramların kökünü bilmek paragrafı çözdürür!",
    postType: "micro",
    targetGrade: "11. Sınıf",
    daysAgo: 2,
    hour: 15,
    visual: {
      type: "comparison",
      badge: "TYT Felsefe • Epistemoloji",
      title: "Rasyonalizm vs Empirizm",
      leftTitle: "RASYONALİZM (Akıl)",
      leftItems: [
        "Doğru bilginin kaynağı akıldır",
        "Doğuştan gelen bilgiler vardır",
        "Sokrates, Platon, Descartes",
        "Matematik kesin bilgi modelidir",
      ],
      rightTitle: "EMPİRİZM (Deney)",
      rightItems: [
        "Bilgi sonradan deneyle kazanılır",
        "Zihin doğuştan boş levhadır",
        "John Locke, David Hume",
        "Duyu verileri temel kaynaktır",
      ],
      palette: "violet",
    },
  },
  {
    authorKey: "teacher_almanca",
    areaName: "9-12. Sınıf Almanca",
    title: "Almancada Artikel (der, die, das) Öğrenme İpuçları",
    caption:
      "Almanca isimleri mutlaka artikeliyle birlikte öğrenin: -ung, -heit, -keit ile biten tüm kelimeler 'die', -chen ve -lein ile bitenler ise 'das' alır!",
    postType: "micro",
    targetGrade: "9. Sınıf",
    daysAgo: 3,
    hour: 11,
    visual: {
      type: "card",
      badge: "Almanca • Artikel Rehberi",
      title: "der / die / das İçin 4 Pratik Kural",
      bullets: [
        "-ung, -heit, -keit, -schaft son ekleri → her zaman DIE",
        "-chen, -lein küçültme ekleri → her zaman DAS",
        "Günler, aylar, mevsimler → her zaman DER",
        "Çoğul tüm isimlerin artikeli → her zaman DIE",
      ],
      palette: "amber",
    },
  },
  {
    authorKey: "teacher_kpss",
    areaName: "KPSS Genel Yetenek",
    title: "KPSS & DGS Sayısal Mantıkta Hızlı Tablo Okuma",
    caption:
      "Sayısal mantık sorularında 1. soruyu doğru modellemek sonraki 3 sorunun cevabını doğrudan verir. Önce kuralları sembolleştirin, sonra şıklara geçin.",
    postType: "micro",
    targetGrade: "Hepsi (Tüm Sınıflar)",
    daysAgo: 1,
    hour: 14,
    visual: {
      type: "quote_tip",
      badge: "KPSS & DGS • Sayısal Mantık",
      bigStat: "4'lü",
      statLabel: "Tek kurguyla 4 soruyu birden çöz",
      quote: "Sayısal mantıkta ilk 90 saniyeyi kurguyu sağlam kurmaya ayırırsan, devamındaki 3 soruyu 30'ar saniyede toplarsın.",
      footer: "Sinan Acar • KPSS & DGS Matematik",
      palette: "teal",
    },
  },
  {
    authorKey: "plat_kpss_ales",
    areaName: "ALES Sayısal",
    title: "ALES ve DGS İçin Zaman Yönetimi Stratejisi",
    caption:
      "ALES'te 100 soruyu 150 dakikada çözmek için soru başına ortalama 1,5 dakika bulunur. Sözel veya sayısalda güçlü olduğunuz testten başlamak ivme kazandırır.",
    postType: "normal",
    targetGrade: "Hepsi (Tüm Sınıflar)",
    daysAgo: 2,
    hour: 16,
    visual: {
      type: "timeline",
      badge: "ALES & DGS • Strateji",
      title: "150 Dakikalık ALES Sınav Planı",
      steps: [
        { stepTitle: "0-55. Dk: Güçlü Olduğun İlk Test", desc: "Taze zihinle yüksek net çıkaracağın bölümden başla" },
        { stepTitle: "55-120. Dk: İkinci Test (1. Tur)", desc: "Takıldığın soruya yıldız koy, kolay ve orta soruları topla" },
        { stepTitle: "120-142. Dk: Yıldızlı Sorular (2. Tur)", desc: "Sayısal mantık ve uzun paragraflara geri dön" },
        { stepTitle: "Son 8 Dk: Optik & İşlem Kontrolü", desc: "Boş ve kaydırma kontrolünü tamamla" },
      ],
      palette: "slate",
    },
  },
  {
    authorKey: "teacher_ozelegitim",
    areaName: "Özel Eğitim Desteği",
    title: "Okuma Güçlüğünde Çok Duyulu Destek Yöntemleri",
    caption:
      "Harf ve ses eşleştirmesini sadece görerek değil; dokunsal kartlarla, ritimle ve büyük puntolu renkli satır takip cetveliyle çalışmak okuma akıcılığını belirgin biçimde artırır.",
    postType: "normal",
    targetGrade: "1. Sınıf",
    daysAgo: 4,
    hour: 10,
    visual: {
      type: "card",
      badge: "Özel Eğitim • Çok Duyulu Öğrenme",
      title: "Akıcı Okumayı Destekleyen 4 Yöntem",
      bullets: [
        "Satır takip cetveliyle görsel odaklanmayı kolaylaştır",
        "Hece ve sesleri renkli bloklarla ayırarak çalıştır",
        "Kısa, başarılı okuma oturumlarıyla özgüveni besle",
        "Kıyaslama yerine çocuğun kendi hızını kutla",
      ],
      palette: "rose",
    },
  },
  {
    authorKey: "teacher_muzik",
    areaName: "Sanat ve Müzik",
    title: "Ders Çalışırken Enstrümantal Müzik Odaklanmayı Nasıl Etkiler?",
    caption:
      "Sözlü şarkılar beynin dil merkezini meşgul ettiği için paragraf çözerken dikkati böler; düşük tempolu sözsüz enstrümantal parçalar ise matematik çalışırken ritim ve odak sağlar.",
    postType: "micro",
    targetGrade: "6. Sınıf",
    daysAgo: 5,
    hour: 17,
    visual: {
      type: "comparison",
      badge: "Müzik & Odak • Bilim",
      title: "Sözlü Müzik vs Enstrümantal Odak",
      leftTitle: "SÖZLÜ MÜZİK",
      leftItems: [
        "Beynin dil merkezini meşgul eder",
        "Paragraf okuma hızını düşürür",
        "Şarkı sözü zihni dağıtır",
        "Sadece mola saatlerinde önerilir",
      ],
      rightTitle: "SÖZSÜZ / ENSTRÜMANTAL",
      rightItems: [
        "Sözlü yük oluşturmaz",
        "Sabit ritim çalışma temposu verir",
        "Dış ortam gürültüsünü maskeler",
        "Matematik & çizimde verimlidir",
      ],
      palette: "violet",
    },
  },
  {
    authorKey: "inst_gaziantep",
    areaName: "LGS Matematik",
    title: "Gaziantep'te LGS Matematik Veri Analizi Atölyesi",
    caption:
      "Daire grafiğini sütun grafiğine dönüştürürken 360° = Toplam Veri sayısını orantıyla kurmak tüm grafik sorularını kolaylaştırır.",
    postType: "micro",
    targetGrade: "8. Sınıf",
    daysAgo: 3,
    hour: 13,
    visual: {
      type: "formula",
      badge: "LGS Matematik • Veri Analizi",
      title: "Daire & Sütun Grafiği Dönüşümleri",
      formulas: [
        { label: "Daire Dilimi Orantısı", expr: "Açı (°) / 360° = Parça / Bütün" },
        { label: "Yüzde - Açı Dönüşümü", expr: "%10 = 36°   |   %25 = 90°   |   %50 = 180°" },
        { label: "Aritmetik Ortalama", expr: "Ort = Verilerin Toplamı / Veri Sayısı" },
        { label: "Açıklık (Değişim Aralığı)", expr: "Açıklık = En Büyük - En Küçük" },
      ],
      note: "Grafik sorusunda önce verilmeyen açıyı 360°'ye tamamlayarak bul!",
      palette: "indigo",
    },
  },
  {
    authorKey: "inst_kocaeli_stem",
    areaName: "Ortaokul Robotik",
    title: "Sensör Kalibrasyonu ve Algoritmik Hata Ayıklama",
    caption:
      "Robotik projelerinde kodunuz beklediğiniz gibi çalışmadığında sorunu ikiye bölün: Önce sensörden gelen ham veriyi ekrana yazdırın, sonra karar bloğunu test edin.",
    postType: "normal",
    targetGrade: "8. Sınıf",
    daysAgo: 4,
    hour: 16,
    visual: { type: "photo", photoKey: "coding_stem" },
  },
  {
    authorKey: "pub_akademik_zirve",
    areaName: "4. Sınıf Matematik",
    title: "4. Sınıfta Kesirler ve Zaman Ölçme Problemleri",
    caption:
      "Saat-dakika dönüşümlerinde 1 saat = 60 dakika olduğunu şekil üzerinde göstererek çalışmak, ilkokul öğrencilerinin problem kurma becerisini hızla geliştirir.",
    postType: "normal",
    targetGrade: "4. Sınıf",
    daysAgo: 5,
    hour: 14,
    visual: {
      type: "card",
      badge: "4. Sınıf Matematik • Ölçme",
      title: "Zaman & Kesir Problemlerinde 4 İpucu",
      bullets: [
        "1 saat = 60 dk, 1 yarım saat = 30 dk, 1 çeyrek = 15 dk",
        "Toplama yaparken 60 dakikayı geçerse 1 saat ekle",
        "Kesir sorularında mutlaka bütün şekil çiz ve boya",
        "Birim kesri (1/payda) bulmadan bütüne gitme",
      ],
      palette: "amber",
    },
  },
  {
    authorKey: "plat_lgs_kulubu",
    areaName: "LGS Deneme Koçluğu",
    title: "LGS Sınav Sabahı İdeal Kahvaltı ve Hazırlık Rutini",
    caption:
      "Sınav sabahı yeni ve ağır yiyecekler yerine her zamanki dengeli kahvaltıyı yapmak, sınav belgelerini bir akşam önceden hazırlamak stresi sıfıra indirir.",
    postType: "normal",
    targetGrade: "LGS Hazırlık",
    daysAgo: 6,
    hour: 10,
    visual: {
      type: "timeline",
      badge: "LGS Hazırlık • Sınav Günü",
      title: "Sınav Öncesi Akşam ve Sabah Planı",
      steps: [
        { stepTitle: "Sınavdan 1 Gün Önce: Ders Çalışmayı Bırak", desc: "Zihni dinlendir, kalem-silgi ve kimliğini akşamdan hazırla" },
        { stepTitle: "Uyku: En Az 8 Saat", desc: "Sabah dinç uyanmak dikkat hatalarını yarıya indirir" },
        { stepTitle: "Kahvaltı: Dengeli ve Tanıdık", desc: "Yüksek şekerli yiyecekler yerine protein ve tam tahıl seç" },
        { stepTitle: "Okula Varış: 30 Dk Erken", desc: "Sıra ve salonuna rahatça yerleş, derin nefes al" },
      ],
      palette: "teal",
    },
  },
  {
    authorKey: "teacher_tarih",
    areaName: "YKS Tarih",
    title: "TYT-AYT Tarihte Kavram Bilgisi: Ferman, Berat, İlmiye, Kalemiye",
    caption:
      "Osmanlı Kültür ve Medeniyeti sorularında yönetici sınıfların (Seyfiye, İlmiye, Kalemiye) görev alanlarını bilmek tüm yorum sorularını çözdürür.",
    postType: "micro",
    targetGrade: "10. Sınıf",
    daysAgo: 5,
    hour: 12,
    visual: {
      type: "card",
      badge: "TYT-AYT Tarih • Osmanlı",
      title: "Osmanlı'da 3 Yönetici Sınıf (Divan)",
      bullets: [
        "Seyfiye (Kılıç): Sadrazam, Vezirler, Yeniçeri Ağası, Kaptan-ı Derya",
        "İlmiye (Bilim/Din/Hukuk): Şeyhülislam, Kazasker, Kadı, Müderris",
        "Kalemiye (Yazı/Maliye): Defterdar, Nişancı, Reisülküttab",
        "Görev alanını bilmek tüm kültür-medeniyet sorularını çözer",
      ],
      palette: "rose",
    },
  },
  {
    authorKey: "teacher_mat_lgs",
    areaName: "LGS Matematik",
    title: "Olasılık: İstenen Durum / Tüm Olası Durumlar",
    caption:
      "Bir olayın olma olasılığı 0 (imkansız) ile 1 (kesin) arasındadır. Bir olayın olma ve olmama olasılıklarının toplamı her zaman 1'e eşittir!",
    postType: "micro",
    targetGrade: "8. Sınıf",
    daysAgo: 6,
    hour: 15,
    visual: {
      type: "formula",
      badge: "LGS Matematik • Olasılık",
      title: "Basit Olayların Olma Olasılığı",
      formulas: [
        { label: "Temel Olasılık Formülü", expr: "P(A) = İstenen Durum / Tüm Durumlar" },
        { label: "Olasılık Sınırları", expr: "0 ≤ P(A) ≤ 1" },
        { label: "Tamamlayıcı Olay", expr: "P(A) + P(A') = 1" },
        { label: "İki Zar / Para Örneği", expr: "n zar → 6ⁿ   |   n para → 2ⁿ" },
      ],
      note: "Soruda 'en az' geçiyorsa tümenden (1 - istenmeyen) gitmek çok hızlıdır!",
      palette: "indigo",
    },
  },

  // ── +24 Brand-New Teacher Posts with Diverse Subject-Matched Visuals ──────
  {
    authorKey: "teacher_kpss",
    areaName: "KPSS Genel Yetenek",
    title: "KPSS & YKS İçin Haftalık Çalışma Planlayıcısı Nasıl Kurulur?",
    caption:
      "Kronometreyle 25 dakikalık odak blokları kurup renkli ayraçlarla tekrar günlerinizi işaretleyin. Plansız 5 saat yerine planlı 2,5 saat çok daha yüksek net getirir!",
    postType: "normal",
    targetGrade: "Hepsi (Tüm Sınıflar)",
    daysAgo: 0,
    hour: 8,
    visual: { type: "photo", photoKey: "kpss_study_planner" },
  },
  {
    authorKey: "teacher_mat_yks",
    areaName: "AYT Matematik",
    title: "Birim Çemberde Trigonometri İşaretleri ve (cos θ, sin θ)",
    caption:
      "Birim çemberde x ekseni kosinüsü, y ekseni sinüsü verir! 'Bütün Sınıf Kara Tahtada Coşar' yerine doğrudan (x, y) koordinat işaretlerinden tüm bölgeleri 2 saniyede çıkarabilirsiniz.",
    postType: "micro",
    targetGrade: "11. Sınıf",
    daysAgo: 0,
    hour: 9,
    visual: {
      type: "diagram",
      badge: "AYT Matematik • Trigonometri",
      title: "Birim Çemberde (cos θ, sin θ) Okuma",
      diagramType: "unit_circle",
      subPoints: [
        "x ekseni → cos θ değeridir",
        "y ekseni → sin θ değeridir",
        "cos²θ + sin²θ = 1 (Pisagor)",
      ],
      captionLine: "Koordinat düzleminin işaretlerini bilmek tüm trigonometrik işaretleri çözer!",
      palette: "indigo",
    },
  },
  {
    authorKey: "teacher_mat_lgs",
    areaName: "9. Sınıf Matematik",
    title: "Kümeler: Venn Şeması ile Problem Çözümü",
    caption:
      "Sınıf problemlerinde 'her iki dersi de sevenler' (A∩B) her zaman kesişim bölgesinden başlanarak yerleştirilir. Venn şeması çizmek işlem hatasını sıfırlar!",
    postType: "micro",
    targetGrade: "9. Sınıf",
    daysAgo: 0,
    hour: 10,
    visual: {
      type: "diagram",
      badge: "9. Sınıf Matematik • Kümeler",
      title: "Venn Şeması & Birleşim Kuralı",
      diagramType: "venn",
      subPoints: [
        "s(A∪B) = s(A) + s(B) - s(A∩B)",
        "Yerleştirmeye daima kesişimden (A∩B) başla",
        "Dışarıda kalanlar Evrensel kümededir",
      ],
      captionLine: "Kesişim bölgesini iki kez saymamak için s(A∩B)'yi çıkarmayı unutma!",
      palette: "violet",
    },
  },
  {
    authorKey: "teacher_fizik",
    areaName: "YKS Fizik",
    title: "Ohm Yasası ve Elektrik Devrelerinde Akım Dağılımı",
    caption:
      "Seri bağlı dirençlerde akım (I) aynıdır, voltaj paylaşılır; paralel bağlı kollarda ise voltaj (V) aynıdır, akım dirençle ters orantılı dağılır!",
    postType: "micro",
    targetGrade: "10. Sınıf",
    daysAgo: 0,
    hour: 11,
    visual: {
      type: "diagram",
      badge: "TYT Fizik • Elektrik",
      title: "Elektrik Devresi ve Ohm Yasası (V = I·R)",
      diagramType: "circuit",
      subPoints: [
        "Seri bağlama: R_eş = R₁ + R₂",
        "Paralel bağlama: 1/R_eş = 1/R₁ + 1/R₂",
        "V = I · R (Volt = Amper × Ohm)",
      ],
      captionLine: "Paralel kollarda direnci küçük olan koldan daha büyük akım geçer!",
      palette: "sky",
    },
  },
  {
    authorKey: "teacher_kimya",
    areaName: "LGS Fen Bilimleri",
    title: "pH Ölçeği: Asitler, Bazlar ve Günlük Hayat Örnekleri",
    caption:
      "pH 0-7 arası asit (limon, sirke, mide asidi; turnusolu kırmızıya çevirir), pH 7-14 arası bazdır (sabun, deterjan, kabartma tozu; turnusolu maviye çevirir).",
    postType: "micro",
    targetGrade: "8. Sınıf",
    daysAgo: 0,
    hour: 12,
    visual: {
      type: "diagram",
      badge: "Fen & Kimya • pH Ölçeği",
      title: "pH 0 - 14 Asit ve Baz Skalası",
      diagramType: "ph_scale",
      subPoints: [
        "pH < 7 → Asit (H⁺ iyonu, ekşi tat)",
        "pH = 7 → Nötr (Saf su, tuz)",
        "pH > 7 → Baz (OH⁻ iyonu, kaygan his)",
      ],
      captionLine: "pH 0'a yaklaştıkça asitlik, 14'e yaklaştıkça bazlık kuvveti artar!",
      palette: "emerald",
    },
  },
  {
    authorKey: "teacher_cografya",
    areaName: "YKS Coğrafya",
    title: "Dünya'nın İç Yapısı: Yer Kabuğu, Manto ve Çekirdek",
    caption:
      "Deprem, volkanizma ve dağ oluşumu gibi iç kuvvetlerin kaynağı Manto'daki konveksiyonel akımlardır. Yer kabuğundan çekirdeğe indikçe sıcaklık, basınç ve yoğunluk artar!",
    postType: "micro",
    targetGrade: "10. Sınıf",
    daysAgo: 1,
    hour: 9,
    visual: {
      type: "diagram",
      badge: "TYT Coğrafya • İç Kuvvetler",
      title: "Dünya'nın Katmanları & İç Kuvvetler",
      diagramType: "earth_layers",
      subPoints: [
        "Yer Kabuğu: Sial (kıtasal) ve Sima (okyanusal)",
        "Manto: İç kuvvetlerin enerji kaynağı",
        "Çekirdek: En sıcak ve en yoğun katman",
      ],
      captionLine: "Yerin derinliklerine inildikçe sıcaklık ve yoğunluk sürekli artar.",
      palette: "amber",
    },
  },
  {
    authorKey: "teacher_turkce",
    areaName: "LGS Türkçe",
    title: "Cümle Çözümlemede Yüklem Merkezli Öge Ağacı",
    caption:
      "Her cümlenin kalbi Yüklem'dir! Yüklemi doğru bulduktan sonra 'kim/ne' ile Özneyi, 'neyi/kimi' ile Nesneyi, 'nerede/nasıl/ne zaman' ile Tümleçleri ağaca bağlayın.",
    postType: "micro",
    targetGrade: "8. Sınıf",
    daysAgo: 1,
    hour: 10,
    visual: {
      type: "diagram",
      badge: "Türkçe • Söz Dizimi",
      title: "Yüklem Merkezli Cümle Ögeleri",
      diagramType: "sentence_tree",
      subPoints: [
        "1. Adım: Yüklemi (fiil/ek-fiil) bul",
        "2. Adım: Özneyi (kim/ne) sor",
        "3. Adım: Nesne & Tümleçleri ayır",
      ],
      captionLine: "Tüm sorular daima YÜKLEM'e sorulur; tamlamalar asla bölünmez!",
      palette: "indigo",
    },
  },
  {
    authorKey: "teacher_ingilizce",
    areaName: "9-12. Sınıf İngilizce",
    title: "Zaman Çizgisi Üzerinde İngilizce Tense Mantığı",
    caption:
      "İngilizce zamanları tek tek ezberlemek yerine zaman çizgisi üzerinde konumlandırın: Geçmişte bitmişse Past (V2), geçmişten bugüne uzanıyorsa Present Perfect (have/has V3)!",
    postType: "micro",
    targetGrade: "9. Sınıf",
    daysAgo: 1,
    hour: 13,
    visual: {
      type: "diagram",
      badge: "İngilizce • Zaman Çizgisi",
      title: "Zaman Çizgisinde Tense Haritası",
      diagramType: "tense_line",
      subPoints: [
        "Past Simple: Geçmişte kesin zamanda bitti",
        "Present Perfect: Geçmiş → Şimdi bağlantısı",
        "Future (will / going to): Gelecek planı",
      ],
      captionLine: "Zaman zarflarına (yesterday vs since/for) bakarak doğru zamanı seç!",
      palette: "teal",
    },
  },
  {
    authorKey: "teacher_muzik",
    areaName: "5-8. Sınıf Müzik",
    title: "Dizek Üzerinde Nota Değerleri ve 4/4'lük Ritim",
    caption:
      "4/4'lük ölçüde her ölçü içinde toplam 4 vuruş bulunur. Birlik nota 4, ikilik nota 2, dörtlük nota 1 vuruş değerindedir.",
    postType: "micro",
    targetGrade: "5. Sınıf",
    daysAgo: 2,
    hour: 11,
    visual: {
      type: "diagram",
      badge: "Müzik • Temel Teori",
      title: "Dizek ve 4/4 Ölçü Birimi",
      diagramType: "music_staff",
      subPoints: [
        "Dizek 5 paralel çizgi ve 4 aralıktan oluşur",
        "Sol anahtarı 2. çizgiden (Sol) başlar",
        "4/4 ölçüde her bölmede 4 dörtlük vuruş vardır",
      ],
      captionLine: "Ritim duygusu matematikteki kesirler (1/2, 1/4, 1/8) ile birebir örtüşür!",
      palette: "rose",
    },
  },
  {
    authorKey: "teacher_geometri",
    areaName: "AYT Matematik",
    title: "Çemberde Açı Kuralları: Merkez Açı vs Çevre Açı",
    caption:
      "Merkez açı gördüğü yayın ölçüsüne eşittir; çevre açı ise gördüğü yayın tam yarısıdır! Çapı gören çevre açı her zaman 90°'dir.",
    postType: "micro",
    targetGrade: "11. Sınıf",
    daysAgo: 1,
    hour: 15,
    visual: {
      type: "formula",
      badge: "Geometri • Çemberde Açı",
      title: "Çemberde En Çok Kullanılan 4 Açı Kuralı",
      formulas: [
        { label: "Merkez Açı", expr: "α = Gördüğü Yay (AB)" },
        { label: "Çevre Açı", expr: "β = Gördüğü Yay / 2" },
        { label: "Çapı Gören Çevre Açı", expr: "∠ACB = 90°  (AB çap ise)" },
        { label: "Kirişler Dörtgeni", expr: "Karşılıklı Açılar Toplamı = 180°" },
      ],
      note: "Aynı yayı gören çevre açıların ölçüleri her zaman birbirine eşittir!",
      palette: "indigo",
    },
  },
  {
    authorKey: "teacher_biyoloji",
    areaName: "AYT Biyoloji",
    title: "Protein Sentezi: Transkripsiyon ve Translasyon Adımları",
    caption:
      "DNA'daki genetik şifreden mRNA sentezlenmesi (transkripsiyon) çekirdekte, mRNA'nın ribozomda okunup proteine dönüşmesi (translasyon) sitoplazmada gerçekleşir.",
    postType: "normal",
    targetGrade: "12. Sınıf",
    daysAgo: 2,
    hour: 14,
    visual: {
      type: "timeline",
      badge: "AYT Biyoloji • Protein Sentezi",
      title: "DNA'dan Proteine 4 Adımlı Akış",
      steps: [
        { stepTitle: "1. Transkripsiyon (Çekirdek)", desc: "DNA'nın anlamlı zincirinden mRNA sentezlenir" },
        { stepTitle: "2. mRNA Çıkışı", desc: "mRNA çekirdek porlarından sitoplazmadaki ribozoma geçer" },
        { stepTitle: "3. tRNA Eşleşmesi", desc: "mRNA kodonları ile tRNA antikodonları eşleşir" },
        { stepTitle: "4. Translasyon (Peptit Bağı)", desc: "Amino asitler birleşir, stop kodonunda sentez biter" },
      ],
      palette: "emerald",
    },
  },
  {
    authorKey: "teacher_edebiyat",
    areaName: "AYT Edebiyat",
    title: "Edebi Sanatlar: Teşbih, İstiare, Mecaz-ı Mürsel ve Kinaye",
    caption:
      "Benzeyen ve kendisine benzetilenin ikisi de varsa Teşbih, sadece biri varsa İstiare olur! Kinaye ise bir sözü hem gerçek hem mecaz anlama gelecek şekilde kullanmaktır.",
    postType: "micro",
    targetGrade: "10. Sınıf",
    daysAgo: 2,
    hour: 16,
    visual: {
      type: "comparison",
      badge: "Edebiyat • Söz Sanatları",
      title: "Teşbih vs İstiare Nasıl Ayırt Edilir?",
      leftTitle: "TEŞBİH (Benzetme)",
      leftItems: [
        "Benzeyen VE benzetilen ikisi de var",
        "Örn: 'Aslan gibi cesur asker'",
        "Benzetme edatı (gibi) olabilir",
        "Güçlü olan özellik vurgulanır",
      ],
      rightTitle: "İSTİARE (Eğretileme)",
      rightItems: [
        "Sadece biri söylenir, diğeri gizli",
        "Açık istiare: 'Aslanlar cephede'",
        "Kapalı istiare: 'Yürek kan ağlıyor'",
        "Mecaz anlam üzerine kurulur",
      ],
      palette: "amber",
    },
  },
  {
    authorKey: "teacher_tarih",
    areaName: "YKS Tarih",
    title: "Atatürk İlkeleri ve İnkılaplarla Eşleşmesi",
    caption:
      "Saltanatın kaldırılması ve TBMM'nin açılması Cumhuriyetçilik; Tevhid-i Tedrisat ve Harf İnkılabı Halkçılık/Laiklik/İnkılapçılık ile doğrudan bağlantılıdır.",
    postType: "micro",
    targetGrade: "12. Sınıf",
    daysAgo: 3,
    hour: 11,
    visual: {
      type: "card",
      badge: "İnkılap Tarihi • 6 İlke",
      title: "Atatürk İlkeleri Anahtar Kelime Rehberi",
      bullets: [
        "Cumhuriyetçilik: Seçim, oy, milli egemenlik, meclis",
        "Milliyetçilik: Bağımsızlık, Türk dili/tarihi, Misak-ı Milli",
        "Halkçılık: Eşitlik, sosyal devlet, ayrıcalıksız toplum",
        "Laiklik: Din-devlet ayrımı, akıl ve bilim rehberliği",
      ],
      palette: "rose",
    },
  },
  {
    authorKey: "teacher_felsefe",
    areaName: "Felsefe ve Mantık",
    title: "Varlık Felsefesi (Ontoloji) ve Ahlak Felsefesi Temelleri",
    caption:
      "Sokrates'e göre bilgi erdemdir ve kimse bilerek kötülük yapmaz; Kant ise ahlaki eylemin çıkara değil 'ödev' bilincine dayanması gerektiğini savunur.",
    postType: "micro",
    targetGrade: "11. Sınıf",
    daysAgo: 3,
    hour: 13,
    visual: {
      type: "quote_tip",
      badge: "Felsefe • Etik & Ödev",
      bigStat: "ÖDEV",
      statLabel: "Kant'ın koşulsuz ahlak yasası",
      quote: "Eylemin sonucu çıkar sağladığı için değil, insanlık onuruna ve ödev bilincine uygun olduğu için değerlidir.",
      footer: "Pelin Eren • Felsefe Grubu",
      palette: "violet",
    },
  },
  {
    authorKey: "teacher_almanca",
    areaName: "5-8. Sınıf Almanca",
    title: "Almancada Günlük Selamlaşma ve Kendini Tanıtma Kalıpları",
    caption:
      "Ich heiße..., Ich komme aus..., Ich wohne in... kalıplarını yüksek sesle tekrar ederek ilk dersten itibaren akıcı konuşmaya başlayabilirsiniz.",
    postType: "micro",
    targetGrade: "6. Sınıf",
    daysAgo: 4,
    hour: 10,
    visual: {
      type: "card",
      badge: "Almanca • Konuşma Başlangıcı",
      title: "İlk 4 Temel Almanca İletişim Kalıbı",
      bullets: [
        "Guten Morgen / Hallo! (Günaydın / Merhaba!)",
        "Wie heißt du? — Ich heiße ... (Adın ne?)",
        "Woher kommst du? — Ich komme aus der Türkei.",
        "Wie geht es dir? — Danke, mir geht es gut!",
      ],
      palette: "sky",
    },
  },
  {
    authorKey: "teacher_sinif",
    areaName: "2. Sınıf Matematik",
    title: "Çarpım Tablosunu Ezberlemeden Ritmik Saymayla Öğrenme",
    caption:
      "2'şer, 3'er, 4'er ve 5'er ritmik sayma oyunlarıyla çarpım tablosunun mantığını kavrayan 2. sınıf öğrencileri çarpma işlemini asla unutmaz.",
    postType: "micro",
    targetGrade: "2. Sınıf",
    daysAgo: 3,
    hour: 15,
    visual: {
      type: "quote_tip",
      badge: "İlkokul Matematik • Ritmik",
      bigStat: "3×4",
      statLabel: "3 tane 4'ün toplamı = 12",
      quote: "Çarpma işlemi, aynı sayının tekrarlı toplamının kısa yoludur. Ezberden önce ritmik sayma ile mantığı kur!",
      footer: "Esra Demirbaş • Sınıf Öğretmeni",
      palette: "amber",
    },
  },
  {
    authorKey: "teacher_bilisim",
    areaName: "Lise Kodlama",
    title: "Temel Web Geliştirme: HTML, CSS ve JavaScript Görevleri",
    caption:
      "Bir web sayfasını insana benzetirsek: HTML iskelettir (yapı), CSS kıyafet ve görünümdür (tasarım), JavaScript ise kas ve beyindir (etkileşim)!",
    postType: "micro",
    targetGrade: "9. Sınıf",
    daysAgo: 2,
    hour: 17,
    visual: {
      type: "timeline",
      badge: "Bilişim • Web Teknolojileri",
      title: "Web Sayfasının 3 Temel Katmanı",
      steps: [
        { stepTitle: "HTML (İskelet)", desc: "Başlık, paragraf, buton ve görsellerin yapısını oluşturur" },
        { stepTitle: "CSS (Görünüm)", desc: "Renk, yazı tipi, boşluk ve mobil uyumlu düzeni sağlar" },
        { stepTitle: "JavaScript (Etkileşim)", desc: "Tıklama, form kontrolü ve dinamik veri akışını yönetir" },
        { stepTitle: "Proje Pratiği", desc: "Küçük bir yapılacaklar listesi yaparak 3'ünü birleştir" },
      ],
      palette: "sky",
    },
  },
  {
    authorKey: "teacher_ozelegitim",
    areaName: "İlkokul Okuma-Yazma",
    title: "Dikkat ve Görsel Algıyı Güçlendiren 5 Dakikalık Ev Oyunları",
    caption:
      "Fark bulma, hafıza kartı eşleştirme ve yönerge takip oyunları çocukların okuma sırasındaki satır atlama sorununu azaltır.",
    postType: "micro",
    targetGrade: "1. Sınıf",
    daysAgo: 4,
    hour: 14,
    visual: {
      type: "card",
      badge: "Özel Eğitim • Dikkat",
      title: "Günde 5 Dakikalık Dikkat Egzersizleri",
      bullets: [
        "İki resim arasındaki 5 farkı süre tutmadan buldur",
        "2 adımlı sesli yönerge ver ('Kalemi al ve masaya koy')",
        "Hafıza kartlarıyla görsel eşleştirme oyunu oyna",
        "Her oturumda mutlaka olumlu geri bildirim ver",
      ],
      palette: "teal",
    },
  },
  {
    authorKey: "teacher_pdr",
    areaName: "Veli: Sınav Dönemi Desteği",
    title: "Sınav Öncesi Veli İletişiminde Yapılması ve Kaçınılması Gerekenler",
    caption:
      "Çocuğunuza 'Kaç net yaptın?' diye sormak yerine 'Bugün hangi konuda kendini daha iyi hissettin?' diye sormak kaygıyı azaltır ve iç motivasyonu güçlendirir.",
    postType: "micro",
    targetGrade: "LGS Hazırlık",
    daysAgo: 1,
    hour: 19,
    visual: {
      type: "comparison",
      badge: "PDR • Veli İletişimi",
      title: "Sınav Döneminde Veli Dili",
      leftTitle: "KAYGI ARTIRAN DİL",
      leftItems: [
        "'Komşunun çocuğu kaç net yapmış?'",
        "'Bu netle istediğin yer zor'",
        "'Neden hala masada değilsin?'",
        "Sadece sonuç odaklı sorgulama",
      ],
      rightTitle: "GÜVEN VEREN DİL",
      rightItems: [
        "'Çabanı görüyorum, yanındayım'",
        "'Eksik konuyu birlikte planlayalım'",
        "'Dinlenmeye de vaktin olmalı'",
        "Süreç ve gelişim odaklı destek",
      ],
      palette: "rose",
    },
  },
  {
    authorKey: "teacher_fen",
    areaName: "LGS Fen Bilimleri",
    title: "Basit Makineler: Kuvvetten Kazanç Varsa Yoldan Kayıp Vardır",
    caption:
      "Hiçbir basit makine işten veya enerjiden kazanç sağlamaz! Kaldıraç, makara ve eğik düzlem sadece uygulanan kuvvetin yönünü veya büyüklüğünü değiştirerek iş kolaylığı sağlar.",
    postType: "micro",
    targetGrade: "8. Sınıf",
    daysAgo: 2,
    hour: 12,
    visual: {
      type: "formula",
      badge: "8. Sınıf Fen • Basit Makineler",
      title: "Basit Makinelerde Kuvvet & İş Kuralları",
      formulas: [
        { label: "Kaldıraç Dengesi", expr: "Kuvvet × Kuvvet Kolu = Yük × Yük Kolu" },
        { label: "Sabit Makara", expr: "F = P  (Kuvvetten kazanç YOK, yön değişir)" },
        { label: "Hareketli Makara", expr: "F = P / 2  (2 kat kuvvet kazancı, 2 kat yol)" },
        { label: "Eğik Düzlem", expr: "F · L = P · h  (Her zaman kuvvet kazancı)" },
      ],
      note: "Basit makinelerde İŞTEN ve ENERJİDEN kesinlikle kazanç sağlanmaz!",
      palette: "emerald",
    },
  },
  {
    authorKey: "teacher_mat_lgs",
    areaName: "LGS Matematik",
    title: "Üslü İfadelerde Çarpma, Bölme ve Bilimsel Gösterim",
    caption:
      "Bilimsel gösterimde a × 10ⁿ yazarken katsayının (|a|) mutlaka 1 ≤ |a| < 10 aralığında olması gerektiğini kontrol edin!",
    postType: "micro",
    targetGrade: "8. Sınıf",
    daysAgo: 3,
    hour: 9,
    visual: {
      type: "formula",
      badge: "LGS Matematik • Üslü Sayılar",
      title: "Üslü İfadeler & Bilimsel Gösterim",
      formulas: [
        { label: "Tabanlar Aynıysa Çarpma", expr: "aˣ · aʸ = aˣ⁺ʸ" },
        { label: "Tabanlar Aynıysa Bölme", expr: "aˣ / aʸ = aˣ⁻ʸ" },
        { label: "Üssün Üssü", expr: "(aˣ)ʸ = aˣ·ʸ" },
        { label: "Bilimsel Gösterim", expr: "a × 10ⁿ   (1 ≤ |a| < 10)" },
      ],
      note: "Virgül sola kayarsa 10'un kuvveti ARTAR, sağa kayarsa AZALIR!",
      palette: "indigo",
    },
  },
  {
    authorKey: "teacher_kimya",
    areaName: "AYT Kimya",
    title: "Kimyasal Denge ve Le Chatelier İlkesi",
    caption:
      "Dengedeki bir sisteme dışarıdan sıcaklık, basınç veya derişim etkisi yapıldığında sistem bu etkiyi azaltacak yönde hareket eder.",
    postType: "micro",
    targetGrade: "11. Sınıf",
    daysAgo: 4,
    hour: 16,
    visual: {
      type: "card",
      badge: "AYT Kimya • Denge",
      title: "Le Chatelier İlkesi 4 Temel Tepkisi",
      bullets: [
        "Giren derişimi artarsa → Denge ürünlere kayar",
        "Hacim küçülürse (basınç artar) → Az mol gaz olan tarafa",
        "Endotermikte sıcaklık artarsa → Ürünlere (Kc artar)",
        "Katalizör denge yönünü ve Kc'yi DEĞİŞTİRMEZ",
      ],
      palette: "teal",
    },
  },
  {
    authorKey: "teacher_biyoloji",
    areaName: "YKS Biyoloji",
    title: "Ekoloji Piramidi ve %10 Enerji Aktarım Yasası",
    caption:
      "Üreticilerden son tüketicilere doğru gidildikçe aktarılan enerji ve toplam biyokütle azalır; dokularda biriken zehirli madde (biyolojik birikim) ise artar!",
    postType: "micro",
    targetGrade: "10. Sınıf",
    daysAgo: 4,
    hour: 11,
    visual: {
      type: "quote_tip",
      badge: "TYT Biyoloji • Ekoloji",
      bigStat: "%10",
      statLabel: "Bir üst basamağa aktarılan enerji oranı",
      quote: "Besin piramidinde yukarı çıkıldıkça aktarılan enerji ve biyokütle azalır, biyolojik birikim (toksik madde) artar.",
      footer: "Selin Tunç • Biyoloji Öğretmeni",
      palette: "emerald",
    },
  },
  {
    authorKey: "teacher_kpss",
    areaName: "DGS Matematik",
    title: "Sayı-Kesir ve Yaş Problemlerinde Zaman Çizelgesi",
    caption:
      "Yaş problemlerinde iki kişi arasındaki yaş farkı yıllar geçse de ASLA değişmez! 't yıl önce / sonra' ifadelerini tabloda herkes için aynı anda güncelleyin.",
    postType: "micro",
    targetGrade: "Hepsi (Tüm Sınıflar)",
    daysAgo: 2,
    hour: 10,
    visual: {
      type: "card",
      badge: "Problemler • Altın Kurallar",
      title: "Yaş Problemlerinde 4 Değişmez Kural",
      bullets: [
        "İki kişinin yaş farkı hiçbir zaman değişmez",
        "n kişinin bugünkü yaşları toplamı t yıl sonra n·t artar",
        "Tabloda 'Şimdi', 't yıl önce', 't yıl sonra' sütunu aç",
        "Doğum yılı büyük olan kişi yaşça daha KÜÇÜKTÜR",
      ],
      palette: "slate",
    },
  },
];

// ── Realistic Approved Comments ───────────────────────────────────────────────
const COMMENTS = [
  {
    postTitlePrefix: "Yeni Nesil Matematikte 5 Adımlı",
    authorKey: "stu_arda",
    content: "Hocam özellikle 4. adım benim çok işime yaradı, hemen işleme dalınca hep işaret hatası yapıyordum. Teşekkürler!",
  },
  {
    postTitlePrefix: "Yeni Nesil Matematikte 5 Adımlı",
    authorKey: "par_hatice",
    content: "Çok faydalı bir özet olmuş Elif hocam, oğlumla birlikte madde madde uyguluyoruz.",
  },
  {
    postTitlePrefix: "TYT Problemlerde Hız Kazanmanın",
    authorKey: "stu_defne",
    content: "Sesli kurgu kurma yöntemini deneyeceğim hocam, 15 süreli problem rutini çok mantıklı.",
  },
  {
    postTitlePrefix: "Paragrafın Şifreleri:",
    authorKey: "stu_emir",
    content: "Geçiş ifadelerinin altını çizmek gerçekten paragrafı çok hızlandırıyor, elinize sağlık hocam.",
  },
  {
    postTitlePrefix: "Sınavda Paniklemeyi Önleyen",
    authorKey: "stu_defne",
    content: "Tur atma taktiği geçen haftaki denemede 4 net birden kazandırdı, kesinlikle panik olmuyor insan.",
  },
  {
    postTitlePrefix: "Deneme Sınavı Bir Sıralama Değil",
    authorKey: "par_hasan",
    content: "Çok kıymetli bir bakış açısı Deniz hocam, net sayısından ziyade yanlış nedenine odaklanmak gerekiyor.",
  },
  {
    postTitlePrefix: "Aşamalı Kaynak Kullanımı:",
    authorKey: "teacher_mat_lgs",
    content: "Kesinlikle katılıyorum, temel işlem akıcılığı oturmadan doğrudan yeni nesle geçmek öğrencide gereksiz kaygı yaratıyor.",
  },
  {
    postTitlePrefix: "Fen Deney Sorularının Anahtarı:",
    authorKey: "stu_arda",
    content: "Birim tuzağına geçen denemede düşmüştüm, artık eksen birimlerini yuvarlak içine alıyorum!",
  },
  {
    postTitlePrefix: "Mol Kavramını 3 Köprüyle Öğrenin",
    authorKey: "stu_defne",
    content: "Tüm birimleri önce mole bağlayınca karışık soru kalmıyor hocam, süper özet!",
  },
  {
    postTitlePrefix: "AYT Edebiyatta Eser-Yazar",
    authorKey: "stu_berat",
    content: "Dönem zihniyetini anlayınca yazarları karıştırmamaya başladım, teşekkürler Ayşe hocam.",
  },
  {
    postTitlePrefix: "Fizik Grafiklerinde Eğim ve Alan",
    authorKey: "stu_berat",
    content: "Sadece eğim ve alan mantığıyla mekanikteki grafik sorularının neredeyse tamamı çıkıyor.",
  },
  {
    postTitlePrefix: "Algoritma Kurarken Akış Şeması",
    authorKey: "stu_ela",
    content: "Kağıda çizince kod yazmak çok daha kolay oldu hocam!",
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

async function main() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.");
  }

  const sb = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  console.log(`Connected to ${supabaseUrl}`);

  // 1. Upload the 6 Nano Banana editorial photos (converted to crisp 1080px WebP)
  const photoUrls = new Map();
  for (const [key, filePath] of Object.entries(PHOTO_SOURCES)) {
    if (!existsSync(filePath)) {
      throw new Error(`Missing generated photo at ${filePath}`);
    }
    const webpBuf = await sharp(filePath)
      .resize({ width: 1080, withoutEnlargement: true })
      .webp({ quality: 84 })
      .toBuffer();
    const url = await uploadWebp(sb, "social-media", `community/photos/${key}.webp`, webpBuf);
    photoUrls.set(key, url);
  }
  console.log(`Uploaded ${photoUrls.size} editorial photos to social-media bucket.`);

  // 2. Load education areas
  const { data: areas, error: areasErr } = await sb
    .from("education_areas")
    .select("id, area_name");
  if (areasErr || !areas?.length) {
    throw new Error(`Could not load education_areas: ${areasErr?.message}`);
  }
  const areaByName = new Map(areas.map((a) => [a.area_name, a.id]));
  const fallbackAreaId = areas[0].id;

  // 3. Load existing auth users
  const { data: authListRes, error: authListErr } = await sb.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (authListErr) throw authListErr;
  const authByEmail = new Map(
    (authListRes.users ?? []).map((u) => [u.email?.toLowerCase(), u]),
  );

  // 4. Upsert 40 realistic profiles + avatars
  const userIdsByKey = new Map();
  let usersCreated = 0;
  let usersUpdated = 0;

  for (const p of PROFILES) {
    const email = p.email.toLowerCase();
    const existingAuth = authByEmail.get(email);
    let userId = existingAuth?.id;

    if (!userId) {
      const { data: created, error: createErr } = await sb.auth.admin.createUser({
        email,
        password: PASSWORD,
        email_confirm: true,
        user_metadata: {
          full_name: p.fullName,
          role: p.role === "teacher" || p.role === "parent" || p.role === "student" ? p.role : "teacher",
          city: p.city,
          ...(p.organizationType ? { organization_type: p.organizationType } : {}),
        },
      });
      if (createErr || !created?.user) {
        console.error(`Failed creating auth user ${email}:`, createErr?.message);
        continue;
      }
      userId = created.user.id;
      usersCreated++;
    } else {
      usersUpdated++;
    }

    userIdsByKey.set(p.key, userId);

    const avatarBuf = await renderAvatarWebp(p.fullName, p.role);
    const avatarUrl = await uploadWebp(sb, "avatars", `community/${p.key}.webp`, avatarBuf);

    const dbRole =
      p.role === "education_institution" ||
      p.role === "education_platform" ||
      p.role === "publisher"
        ? "platform"
        : p.role;
    const boundedReputation = Math.min(99, Math.max(10, p.reputationScore));

    const { error: userUpdateErr } = await sb.from("users").upsert(
      {
        id: userId,
        email,
        full_name: p.fullName,
        role: dbRole,
        organization_type: p.organizationType ?? null,
        city: p.city,
        district: p.district,
        school_name: p.schoolName ?? null,
        grade_level: p.gradeLevel ?? null,
        classroom: p.classroom ?? null,
        bio: p.bio,
        avatar_url: avatarUrl,
        is_verified: p.isVerified,
        is_premium: p.isPremium,
        role_selection_completed: true,
        account_status: "active",
        reputation_score: boundedReputation,
        level: p.level,
        total_points: boundedReputation * 25,
      },
      { onConflict: "id" },
    );

    if (userUpdateErr) {
      console.error(`Failed updating public.users for ${email}:`, userUpdateErr.message);
    }

    if (p.isPremium) {
      const { data: existingSub } = await sb
        .from("user_subscriptions")
        .select("id")
        .eq("user_id", userId)
        .maybeSingle();

      if (!existingSub) {
        await sb.from("user_subscriptions").insert({
          user_id: userId,
          tier: "zigo_plus",
          current_period_end: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
        });
      }
    }

    const areaIds = (p.areaNames ?? [])
      .map((name) => areaByName.get(name))
      .filter(Boolean);
    if (areaIds.length > 0) {
      await sb.from("user_interests").delete().eq("user_id", userId);
      await sb.from("user_interests").insert(
        areaIds.map((areaId) => ({ user_id: userId, area_id: areaId })),
      );
    }
  }

  console.log(`Profiles ready: ${usersCreated} created, ${usersUpdated} updated (${userIdsByKey.size} total, all with avatars).`);

  // 5. Generate & upload post visuals + upsert 52 posts
  const postIdsByTitle = new Map();
  let postsCreated = 0;
  let postsUpdated = 0;

  for (let idx = 0; idx < POSTS.length; idx++) {
    const post = POSTS[idx];
    const authorId = userIdsByKey.get(post.authorKey);
    const authorProfile = PROFILES.find((p) => p.key === post.authorKey);
    if (!authorId || !authorProfile) continue;

    let mediaUrl = null;
    if (post.visual?.type === "photo") {
      mediaUrl = photoUrls.get(post.visual.photoKey) ?? null;
    } else if (post.visual?.type === "card") {
      const cardBuf = await renderInfographicWebp({
        badge: post.visual.badge,
        title: post.visual.title,
        bullets: post.visual.bullets,
        footer: authorProfile.fullName,
        paletteName: post.visual.palette,
      });
      const cardPath = `community/cards/${String(idx + 1).padStart(2, "0")}-${slugifyPath(post.title)}.webp`;
      mediaUrl = await uploadWebp(sb, "social-media", cardPath, cardBuf);
    } else if (post.visual?.type === "comparison") {
      const cardBuf = await renderComparisonWebp({
        badge: post.visual.badge,
        title: post.visual.title,
        leftTitle: post.visual.leftTitle,
        leftItems: post.visual.leftItems,
        rightTitle: post.visual.rightTitle,
        rightItems: post.visual.rightItems,
        footer: authorProfile.fullName,
        paletteName: post.visual.palette,
      });
      const cardPath = `community/cards/${String(idx + 1).padStart(2, "0")}-${slugifyPath(post.title)}.webp`;
      mediaUrl = await uploadWebp(sb, "social-media", cardPath, cardBuf);
    } else if (post.visual?.type === "formula") {
      const cardBuf = await renderFormulaWebp({
        badge: post.visual.badge,
        title: post.visual.title,
        formulas: post.visual.formulas,
        note: post.visual.note,
        footer: authorProfile.fullName,
        paletteName: post.visual.palette,
      });
      const cardPath = `community/cards/${String(idx + 1).padStart(2, "0")}-${slugifyPath(post.title)}.webp`;
      mediaUrl = await uploadWebp(sb, "social-media", cardPath, cardBuf);
    } else if (post.visual?.type === "timeline") {
      const cardBuf = await renderTimelineWebp({
        badge: post.visual.badge,
        title: post.visual.title,
        steps: post.visual.steps,
        footer: authorProfile.fullName,
        paletteName: post.visual.palette,
      });
      const cardPath = `community/cards/${String(idx + 1).padStart(2, "0")}-${slugifyPath(post.title)}.webp`;
      mediaUrl = await uploadWebp(sb, "social-media", cardPath, cardBuf);
    } else if (post.visual?.type === "quote_tip") {
      const cardBuf = await renderQuoteTipWebp({
        badge: post.visual.badge,
        bigStat: post.visual.bigStat,
        statLabel: post.visual.statLabel,
        quote: post.visual.quote,
        footer: post.visual.footer ?? authorProfile.fullName,
        paletteName: post.visual.palette,
      });
      const cardPath = `community/cards/${String(idx + 1).padStart(2, "0")}-${slugifyPath(post.title)}.webp`;
      mediaUrl = await uploadWebp(sb, "social-media", cardPath, cardBuf);
    } else if (post.visual?.type === "diagram") {
      const cardBuf = await renderDiagramWebp({
        badge: post.visual.badge,
        title: post.visual.title,
        diagramType: post.visual.diagramType,
        captionLine: post.visual.captionLine,
        subPoints: post.visual.subPoints,
        footer: authorProfile.fullName,
        paletteName: post.visual.palette,
      });
      const cardPath = `community/cards/${String(idx + 1).padStart(2, "0")}-${slugifyPath(post.title)}.webp`;
      mediaUrl = await uploadWebp(sb, "social-media", cardPath, cardBuf);
    }

    const { data: existingPost } = await sb
      .from("social_posts")
      .select("id")
      .eq("author_id", authorId)
      .eq("title", post.title)
      .maybeSingle();

    if (existingPost) {
      await sb
        .from("social_posts")
        .update({
          media_url: mediaUrl,
          media_type: "image",
          is_reel: false,
        })
        .eq("id", existingPost.id);
      postsUpdated++;
      postIdsByTitle.set(post.title, existingPost.id);
      continue;
    }

    const areaId = areaByName.get(post.areaName) ?? fallbackAreaId;
    const isStudentOrParent =
      authorProfile.role === "student" || authorProfile.role === "parent";

    const { data: insertedPost, error: postErr } = await sb
      .from("social_posts")
      .insert({
        author_id: authorId,
        area_id: areaId,
        title: post.title,
        caption: post.caption,
        media_url: mediaUrl,
        media_type: "image",
        is_reel: false,
        post_type: post.postType,
        target_grade: post.targetGrade,
        city: authorProfile.city,
        district: authorProfile.district,
        external_url: post.externalUrl ?? null,
        is_discoverable: isStudentOrParent ? false : (post.isDiscoverable ?? true),
        followers_only: isStudentOrParent ? true : (post.followersOnly ?? false),
        target_audience: isStudentOrParent ? "followers" : (post.targetAudience ?? "all"),
        created_at: daysAgo(post.daysAgo, post.hour),
      })
      .select("id")
      .single();

    if (postErr) {
      console.error(`Failed inserting post "${post.title}":`, postErr.message);
      continue;
    }

    postsCreated++;
    postIdsByTitle.set(post.title, insertedPost.id);
  }

  console.log(`Posts ready: ${postsCreated} created, ${postsUpdated} updated with images (${postIdsByTitle.size} total).`);

  // 6. Seed realistic follow graph
  const creatorKeys = PROFILES.filter((p) =>
    ["teacher", "education_institution", "education_platform", "publisher"].includes(p.role),
  ).map((p) => p.key);
  const studentParentKeys = PROFILES.filter((p) =>
    ["student", "parent"].includes(p.role),
  ).map((p) => p.key);

  const followPairs = [];
  for (const spKey of studentParentKeys) {
    for (const cKey of creatorKeys.slice(0, 14)) {
      followPairs.push([spKey, cKey]);
    }
  }
  for (let i = 0; i < studentParentKeys.length; i++) {
    for (let j = 0; j < studentParentKeys.length; j++) {
      if (i !== j) followPairs.push([studentParentKeys[i], studentParentKeys[j]]);
    }
  }
  for (const tKey of creatorKeys.slice(0, 14)) {
    for (const orgKey of creatorKeys.slice(14)) {
      followPairs.push([tKey, orgKey]);
    }
  }

  let followsAdded = 0;
  for (const [fKey, tKey] of followPairs) {
    const followerId = userIdsByKey.get(fKey);
    const followingId = userIdsByKey.get(tKey);
    if (!followerId || !followingId || followerId === followingId) continue;

    const { error: followErr } = await sb.from("follows").upsert(
      { follower_id: followerId, following_id: followingId },
      { onConflict: "follower_id,following_id", ignoreDuplicates: true },
    );
    if (!followErr) followsAdded++;
  }

  const { data: admins } = await sb.from("platform_admins").select("user_id");
  for (const admin of admins ?? []) {
    for (const cKey of creatorKeys.slice(0, 12)) {
      const targetId = userIdsByKey.get(cKey);
      if (targetId && admin.user_id !== targetId) {
        await sb.from("follows").upsert(
          { follower_id: admin.user_id, following_id: targetId },
          { onConflict: "follower_id,following_id", ignoreDuplicates: true },
        );
      }
    }
  }
  console.log(`Follows synced (${followsAdded} community edges processed).`);

  // 7. Seed likes
  const allCommunityIds = [...userIdsByKey.values()];
  let likesAdded = 0;
  for (const [title, postId] of postIdsByTitle.entries()) {
    const postDef = POSTS.find((p) => p.title === title);
    if (!postDef || postDef.isDiscoverable === false) continue;

    const likeCountTarget = 8 + (title.length % 11);
    for (let i = 0; i < Math.min(likeCountTarget, allCommunityIds.length); i++) {
      const likerId = allCommunityIds[(i * 3 + title.length) % allCommunityIds.length];
      const { error: likeErr } = await sb.from("post_likes").upsert(
        { post_id: postId, user_id: likerId },
        { onConflict: "post_id,user_id", ignoreDuplicates: true },
      );
      if (!likeErr) likesAdded++;
    }
  }
  console.log(`Likes synced (${likesAdded} processed).`);

  // 8. Seed comments
  let commentsAdded = 0;
  for (const c of COMMENTS) {
    const commenterId = userIdsByKey.get(c.authorKey);
    if (!commenterId) continue;

    const matchedEntry = [...postIdsByTitle.entries()].find(([title]) =>
      title.startsWith(c.postTitlePrefix),
    );
    if (!matchedEntry) continue;
    const [, postId] = matchedEntry;

    const { data: existingComment } = await sb
      .from("post_comments")
      .select("id")
      .eq("post_id", postId)
      .eq("user_id", commenterId)
      .eq("content", c.content)
      .maybeSingle();

    if (existingComment) continue;

    const { error: commentErr } = await sb.from("post_comments").insert({
      post_id: postId,
      user_id: commenterId,
      content: c.content,
      moderation_status: "approved",
    });
    if (!commentErr) commentsAdded++;
  }
  console.log(`Comments added: ${commentsAdded}.`);
  console.log("DONE seeding expanded realistic Zigo community with images & avatars.");
}

main().catch((err) => {
  console.error("Seed error:", err);
  process.exit(1);
});
