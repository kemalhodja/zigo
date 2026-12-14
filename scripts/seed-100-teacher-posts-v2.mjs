/* global console, process */

/**
 * seed-100-teacher-posts-v2.mjs
 *
 * Generates 100 MORE original, curriculum-aligned WebP visuals (1080x1080)
 * across the 20 existing verified teacher accounts (5 additional posts per teacher),
 * uploads them to `social-media/community/teacher-pack-2/`, and inserts them idempotently.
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

for (const file of [".env.vercel.production", ".env.local", ".env.production.local", ".env"]) {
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

function minutesAgo(mins) {
  return new Date(Date.now() - mins * 60 * 1000).toISOString();
}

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

const TEACHER_POSTS_V2 = [
  // 1. teacher_mat_lgs
  { authorKey: "teacher_mat_lgs", areaName: "LGS Matematik", targetGrade: "8. Sınıf", title: "Köklü Sayılarda Toplama ve Çıkarma Kuralı", caption: "Kök içleri aynı olmayan sayılar toplanamaz! Önce a√b biçimine çevirip sonra katsayıları toplayıp çıkarın.", visual: { type: "solved_example", badge: "LGS Matematik • Köklü Sayılar", title: "Kök İçlerini Eşitleyerek Toplama", question: "√12 + √27 işleminin sonucu kaçtır?", steps: ["12 = 4×3 olduğundan √12 = 2√3", "27 = 9×3 olduğundan √27 = 3√3", "Katsayıları topla: 2√3 + 3√3 = 5√3"], answer: "5√3", palette: "indigo" } },
  { authorKey: "teacher_mat_lgs", areaName: "LGS Matematik", targetGrade: "8. Sınıf", title: "Dönüşüm Geometrisi: Öteleme ve Yansıma", caption: "x eksenine göre yansımada y'nin işareti, y eksenine göre yansımada x'in işareti değişir; ötelemede ise koordinata ekleme/çıkarma yapılır.", visual: { type: "formula", badge: "8. Sınıf • Dönüşüm Geometrisi", title: "Koordinatta Öteleme & Yansıma", formulas: [{ label: "x Eksenine Göre Yansıma", expr: "P(x, y) → P'(x, -y)" }, { label: "y Eksenine Göre Yansıma", expr: "P(x, y) → P'(-x, y)" }, { label: "Sağa a, Yukarı b Öteleme", expr: "P(x, y) → P'(x + a, y + b)" }, { label: "Sola a, Aşağı b Öteleme", expr: "P(x, y) → P'(x - a, y - b)" }], note: "Yansıma ve öteleme sonucunda şeklin boyutu ve açıları DEĞİŞMEZ!", palette: "violet" } },
  { authorKey: "teacher_mat_lgs", areaName: "LGS Matematik", targetGrade: "8. Sınıf", title: "Üçgende Açıortay ve Kenarortay Farkı", caption: "Açıortay köşedeki açıyı iki eş açıya, kenarortay karşı kenarı iki eş parçaya böler; yükseklik ise karşı kenara 90° dik iner.", visual: { type: "comparison", badge: "8. Sınıf • Üçgenler", title: "Açıortay vs Kenarortay", leftTitle: "AÇIORTAY", leftItems: ["Köşe açısını 2 eş parçaya böler", "İç teğet çemberin merkezinde kesişir", "Katlama sorularında açıortay oluşur", "Birim açı eşitliği sağlar"], rightTitle: "KENARORTAY", rightItems: ["Karşı kenarı 2 eş parçaya böler", "Ağırlık merkezinde (G) kesişir", "Üçgeni 2 eşit alanlı üçgene ayırır", "G noktası 1:2 oranında böler"], palette: "sky" } },
  { authorKey: "teacher_mat_lgs", areaName: "LGS Matematik", targetGrade: "8. Sınıf", title: "Çarpanlara Ayırma: Ortak Parantez ve Gruplandırma", caption: "Önce tüm terimlerdeki ortak çarpanı (sayı ve değişkenlerin en küçük üssünü) parantez dışına alın.", visual: { type: "card", badge: "8. Sınıf • Cebir", title: "Çarpanlara Ayırmada 4 Adım", bullets: ["1) Ortak çarpan parantezine al (örn: 6x² + 9x = 3x(2x+3))", "2) İki terimli ise iki kare farkı (a² - b²) ara", "3) Üç terimli ise tam kare (a ± b)² kontrol et", "4) Çarpımları verip açılımı kontrol ederek doğrula"], palette: "teal" } },
  { authorKey: "teacher_mat_lgs", areaName: "7. Sınıf Matematik", targetGrade: "7. Sınıf", title: "Doğru Orantı vs Ters Orantı Problemleri", caption: "İki çokluk aynı anda artıyorsa (bölümleri sabit) Doğru Orantı; biri artarken diğeri aynı oranda azalıyorsa (çarpımları sabit) Ters Orantıdır.", visual: { type: "comparison", badge: "7. Sınıf • Oran-Orantı", title: "Doğru vs Ters Orantı", leftTitle: "DOĞRU ORANTI (y/x = k)", leftItems: ["Biri artarken diğeri de artar", "Çapraz çarpım yapılır", "Örn: İşçi sayısı - yapılan iş", "Grafiği orijinden geçen doğrudur"], rightTitle: "TERS ORANTI (x·y = k)", rightItems: ["Biri artarken diğeri azalır", "Karşılıklı düz çarpım yapılır", "Örn: Hız - varış süresi", "Grafiği eksenlere yaklaşan eğridir"], palette: "amber" } },

  // 2. teacher_mat_yks
  { authorKey: "teacher_mat_yks", areaName: "AYT Matematik", targetGrade: "10. Sınıf", title: "Karmaşık Sayılar: i² = -1 ve Eşlenik Kavramı", caption: "i'nin kuvvetleri her 4 adımda bir tekrar eder (i¹=i, i²=-1, i³=-i, i⁴=1). Üssü 4'e bölüp kalanı alın!", visual: { type: "formula", badge: "AYT Matematik • Karmaşık Sayılar", title: "Karmaşık Sayılar ve i'nin Kuvvetleri", formulas: [{ label: "Sanal Birim", expr: "i = √(-1)   ⇒   i² = -1" }, { label: "4'lü Döngü", expr: "i¹=i | i²=-1 | i³=-i | i⁴=1" }, { label: "Karmaşık Sayı & Eşlenik", expr: "z = a + bi   ⇒   z̄ = a - bi" }, { label: "Eşlenik Çarpımı", expr: "z · z̄ = a² + b²  (Gerçel sayı!)" }], note: "Paydada i varsa kesinlikle eşleniği ile genişleterek düzenle!", palette: "indigo" } },
  { authorKey: "teacher_mat_yks", areaName: "AYT Matematik", targetGrade: "12. Sınıf", title: "Logaritma Özellikleri: Çarpım, Bölüm ve Taban Değiştirme", caption: "Logaritmada çarpım toplama dönüşür, bölüm farka dönüşür! Taban ve iç daima pozitif, taban ise 1'den farklı olmalıdır.", visual: { type: "formula", badge: "AYT Matematik • Logaritma", title: "4 Temel Logaritma Özelliği", formulas: [{ label: "Çarpımın Logaritması", expr: "logₐ(x · y) = logₐx + logₐy" }, { label: "Bölümün Logaritması", expr: "logₐ(x / y) = logₐx - logₐy" }, { label: "Üs Başa İner", expr: "logₐ(xⁿ) = n · logₐx" }, { label: "Taban Değiştirme", expr: "logₐb = log_c(b) / log_c(a)" }], note: "logₐ(1) = 0 ve logₐ(a) = 1 olduğunu asla unutma!", palette: "violet" } },
  { authorKey: "teacher_mat_yks", areaName: "AYT Matematik", targetGrade: "12. Sınıf", title: "Türev ile Maksimum-Minimum Problemleri", caption: "Bir fonksiyonun yerel ekstremum (en büyük / en küçük) noktalarında 1. türev sıfıra eşittir (f'(x) = 0) ve işaret değiştirir.", visual: { type: "timeline", badge: "AYT Matematik • Türev Uygulama", title: "Max-Min Problemini 4 Adımda Çöz", steps: [{ stepTitle: "1. Tek Değişkenli Fonksiyon Kur", desc: "İstenen alanı/hacmi tek değişken f(x) cinsinden yaz" }, { stepTitle: "2. 1. Türevi Al ve 0'a Eşitle", desc: "f'(x) = 0 denkleminin köklerini (kritik noktaları) bul" }, { stepTitle: "3. İşaret Tablosu Yap", desc: "(+) → (-) geçişi maksimum, (-) → (+) geçişi minimumdur" }, { stepTitle: "4. İstenen Değeri Hesapla", desc: "Bulduğun x değerini f(x) fonksiyonunda yerine koy" }], palette: "sky" } },
  { authorKey: "teacher_mat_yks", areaName: "TYT Matematik", targetGrade: "10. Sınıf", title: "Binom Açılımında Sabit Terim ve Katsayılar Toplamı", caption: "Bir açılımda katsayılar toplamı için değişkenlere 1, sabit terim için değişkenlere 0 yazılır!", visual: { type: "quote_tip", badge: "TYT-AYT • Binom & Polinom", bigStat: "x = 1", statLabel: "Katsayılar toplamı için x = 1 yaz", quote: "İster polinom ister binom açılımı olsun: Katsayılar toplamı sorulunca x yerine 1, sabit terim sorulunca x yerine 0 yaz!", footer: "Kerem Demirci • Matematik", palette: "rose" } },
  { authorKey: "teacher_mat_yks", areaName: "YKS Matematik", targetGrade: "11. Sınıf", title: "Parabol ile Doğrunun Birbirine Göre Durumu", caption: "f(x) = g(x) ortak çözüm denkleminin diskriminantı Δ > 0 ise iki noktada kesişir, Δ = 0 ise teğettir, Δ < 0 ise kesişmez.", visual: { type: "solved_example", badge: "AYT Matematik • Parabol", title: "Parabol ve Doğrunun Teğet Olma Şartı", question: "y = x² + 2x + k parabolü y = 4x - 1 doğrusuna teğet ise k kaçtır?", steps: ["Denklemleri eşitle: x² + 2x + k = 4x - 1", "Tek tarafta topla: x² - 2x + (k + 1) = 0", "Teğetlik şartı Δ = 0: (-2)² - 4(1)(k+1) = 0 → 4 - 4k - 4 = 0"], answer: "k = 0", palette: "emerald" } },

  // 3. teacher_geometri
  { authorKey: "teacher_geometri", areaName: "LGS Matematik", targetGrade: "9. Sınıf", title: "Üçgende Açı-Kenar Bağıntıları (Üçgen Eşitsizliği)", caption: "Bir üçgende herhangi bir kenar uzunluğu diğer iki kenarın toplamından KÜÇÜK, farkının mutlak değerinden BÜYÜKTÜR!", visual: { type: "formula", badge: "Geometri • Üçgen Eşitsizliği", title: "Üçgen Oluşma Şartı & Açı-Kenar", formulas: [{ label: "Üçgen Eşitsizliği", expr: "|b - c| < a < b + c" }, { label: "Büyük Açı - Büyük Kenar", expr: "m(A) > m(B) > m(C)  ⇔  a > b > c" }, { label: "Geniş Açı Şartı (A > 90°)", expr: "a² > b² + c²" }, { label: "Dar Açı Şartı (A < 90°)", expr: "a² < b² + c²" }], note: "Kenarların tam sayı olması sorulursa aralığı daraltmayı unutma!", palette: "indigo" } },
  { authorKey: "teacher_geometri", areaName: "TYT Matematik", targetGrade: "10. Sınıf", title: "Paralelkenar ve Eşkenar Dörtgen Özellikleri", caption: "Eşkenar dörtgenin köşegenleri birbirini DİK ortalar ve aynı zamanda açıortaydır; alanı köşegenlerin çarpımının yarısıdır.", visual: { type: "comparison", badge: "Geometri • Dörtgenler", title: "Paralelkenar vs Eşkenar Dörtgen", leftTitle: "PARALELKENAR", leftItems: ["Karşılıklı kenarlar paralel ve eşit", "Köşegenler birbirini ortalar", "Ardışık açılar toplamı 180°", "Alan = taban × yükseklik"], rightTitle: "EŞKENAR DÖRTGEN", rightItems: ["4 kenarı da birbirine eşittir", "Köşegenler DİK kesişir (90°)", "Köşegenler açıortaydır", "Alan = (e · f) / 2"], palette: "teal" } },
  { authorKey: "teacher_geometri", areaName: "TYT Matematik", targetGrade: "10. Sınıf", title: "Yamukta Orta Taban ve Alan Formülü", caption: "Yamukta orta taban alt ve üst tabanların aritmetik ortalamasıdır: Orta Taban = (a + c) / 2.", visual: { type: "solved_example", badge: "Geometri • Yamuk", title: "Yamukta Orta Taban ve Alan", question: "Alt tabanı 14 cm, üst tabanı 6 cm ve yüksekliği 5 cm olan yamuğun alanı kaç cm²'dir?", steps: ["Orta tabanı bul: (14 + 6) / 2 = 10 cm", "Yamuğun Alanı = Orta Taban × Yükseklik", "10 × 5 = 50 cm²"], answer: "Alan = 50 cm²", palette: "amber" } },
  { authorKey: "teacher_geometri", areaName: "AYT Matematik", targetGrade: "11. Sınıf", title: "Analitik Geometride Doğruların Dikliği (m₁ · m₂ = -1)", caption: "İki doğru birbirine paralelse eğimleri EŞİT (m₁ = m₂), birbirine dik ise eğimleri çarpımı -1'dir!", visual: { type: "quote_tip", badge: "Analitik Geometri • Eğim", bigStat: "-1", statLabel: "Dik doğruların eğimleri çarpımı", quote: "İki doğru paralelse eğimleri eşittir (m₁ = m₂); dik kesişiyorlarsa eğimleri çarpımı daima -1'dir (m₁ · m₂ = -1).", footer: "Tolga Avcı • Geometri", palette: "rose" } },
  { authorKey: "teacher_geometri", areaName: "AYT Matematik", targetGrade: "11. Sınıf", title: "Daire Diliminin Alanı ve Yay Uzunluğu", caption: "Merkez açısı α olan daire diliminin alanı tüm daire alanının α/360 katıdır!", visual: { type: "formula", badge: "Geometri • Dairede Alan", title: "Daire ve Daire Dilimi Formülleri", formulas: [{ label: "Dairenin Alanı", expr: "A = π · r²" }, { label: "Dairenin Çevresi", expr: "Ç = 2 · π · r" }, { label: "α Derecelik Dilim Alanı", expr: "A_dilim = π · r² · (α / 360°)" }, { label: "α Derecelik Yay Uzunluğu", expr: "|AB| = 2 · π · r · (α / 360°)" }], note: "Dilim alanını (Yay Uzunluğu × r) / 2 ile üçgen gibi de hesaplayabilirsin!", palette: "sky" } },

  // 4. teacher_turkce
  { authorKey: "teacher_turkce", areaName: "TYT Türkçe", targetGrade: "10. Sınıf", title: "Noktalı Virgül (;) Nerelerde Kullanılır?", caption: "Ögeleri arasında virgül bulunan sıralı cümleleri ayırmak için veya tür/takım adlarını ayırmak için noktalı virgül kullanılır.", visual: { type: "card", badge: "Türkçe • Noktalama", title: "Noktalı Virgülün 3 Temel Görevi", bullets: ["1) Tür ve takımları ayırır: 'Erkek çocuklara Ali, Mert; kızlara Ece, Ela adı verildi.'", "2) Ögelerinde virgül olan sıralı cümleleri ayırır", "3) İkiden fazla eş değer ögeli cümlede özneden sonra konur", "Noktalı virgülden sonra özel ad değilse KÜÇÜK harfle başlanır"], palette: "indigo" } },
  { authorKey: "teacher_turkce", areaName: "TYT Türkçe", targetGrade: "9. Sınıf", title: "Ses Olayları: Ünsüz Yumuşaması ve Benzeşmesi", caption: "p-ç-t-k ile biten sözcüğe ünlü geldiğinde b-c-d-g/ğ'ye dönüşmesi yumuşama; sert ünsüzden (fıstıkçı şahap) sonra c-d-g'nin ç-t-k olması benzeşmedir.", visual: { type: "comparison", badge: "TYT Türkçe • Ses Bilgisi", title: "Ünsüz Yumuşaması vs Benzeşmesi", leftTitle: "ÜNSÜZ YUMUŞAMASI", leftItems: ["p, ç, t, k → b, c, d, g/ğ", "Ünlü ile başlayan ek gelince olur", "Örn: kitap+ı → kitabı", "Özel isimlerde yazıda yumuşama olmaz!"], rightTitle: "ÜNSÜZ BENZEŞMESİ", rightItems: ["Fıstıkçı Şahap + c,d,g → ç,t,k", "Sertleşme olarak da bilinir", "Örn: sınıf+da → sınıfta", "1923'te, 2005'te (sayılarda uyulur!)"], palette: "amber" } },
  { authorKey: "teacher_turkce", areaName: "LGS Türkçe", targetGrade: "8. Sınıf", title: "Sözcükte Yapı: Yapım Eki vs Çekim Eki", caption: "Yapım eki sözcüğün anlamını veya türünü değiştirip yeni kelime türetir (göz → gözlük); çekim eki ise anlamı değiştirmez (göz → gözler).", visual: { type: "solved_example", badge: "Türkçe • Sözcük Yapısı", title: "Basit, Türemiş, Birleşik Sözcük", question: "'Gözlükçülerimiz' sözcüğünün kök ve eklerini ayırarak yapısını bulunuz.", steps: ["Kök: göz (isim kökü)", "Yapım ekleri: -lük (gözlük), -çü (gözlükçü) → Türemiş!", "Çekim ekleri: -ler (çoğul), -imiz (iyelik)"], answer: "Yapısına göre TÜREMİŞ sözcük", palette: "emerald" } },
  { authorKey: "teacher_turkce", areaName: "TYT Türkçe", targetGrade: "10. Sınıf", title: "Sayıların ve Kısaltmaların Yazımı", caption: "Birden fazla sözcükten oluşan sayılar (yüz yirmi beş) ayrı, çek-senet işlemlerinde bitişik yazılır; üleştirme sayıları rakamla değil yazıyla (ikişer ✓, 2'şer ❌) yazılır!", visual: { type: "quote_tip", badge: "Türkçe • Yazım Kuralı", bigStat: "2'şer ❌", statLabel: "Üleştirme sayıları rakamla yazılmaz!", quote: "Üleştirme sayıları daima yazıyla yazılır: 'ikişer', 'beşer', 'onar' doğrudur; '2'şer', '5'er' kesinlikle yanlıştır!", footer: "Zeynep Aksoy • Türkçe", palette: "rose" } },
  { authorKey: "teacher_turkce", areaName: "TYT Türkçe", targetGrade: "12. Sınıf", title: "Paragrafta Yardımcı Düşünce Soruları Nasıl Çözülür?", caption: "'Değinilmemiştir / ulaşılamaz' sorularında önce şıkları hızlıca tarayıp anahtar kelimeleri zihinde tutarak metni okumak süreyi yarıya düşürür.", visual: { type: "timeline", badge: "TYT Türkçe • Paragraf", title: "Olumsuz Soru Kökünde 4 Hızlı Adım", steps: [{ stepTitle: "1. Önce Soru Kökünü Oku", desc: "'Değinilmemiştir / çıkarılamaz' olumsuz ifadesini yuvarlak içine al" }, { stepTitle: "2. Şıklardaki Anahtar Kelimeleri Gör", desc: "5 şıkkın özünü 5 saniyede gözden geçir" }, { stepTitle: "3. Metni Tarayarak Ele", desc: "Metinde rastladığın şıkkın üzerine hemen tik at" }, { stepTitle: "4. Kalan Şıkkı Doğrula", desc: "Eşleşmeyen tek şıkkı metne tekrar bakarak işaretle" }], palette: "teal" } },

  // 5. teacher_edebiyat
  { authorKey: "teacher_edebiyat", areaName: "AYT Edebiyat", targetGrade: "10. Sınıf", title: "İslamiyet Öncesi Türk Şiiri: Koşuk, Sagu, Sav", caption: "Koşuk doğa-aşk-yiğitlik (halkta Koşma, divanda Gazel benzeri), Sagu ölüm/yas (halkta Ağıt, divanda Mersiye), Sav ise atasözüdür.", visual: { type: "card", badge: "AYT Edebiyat • İslamiyet Öncesi", title: "Sözlü Dönem 4 Temel Tür", bullets: ["Koşuk: Yuğ ve şölenlerde kopuz eşliğinde aşk, doğa, yiğitlik", "Sagu: Yuğ törenlerinde ölen kişinin erdemlerini anlatan ağıt", "Sav: Dönemin özlü sözleri ve atasözleri", "Destan: Ulusları derinden etkileyen olağanüstü olaylar (Oğuz Kağan)"], palette: "indigo" } },
  { authorKey: "teacher_edebiyat", areaName: "AYT Edebiyat", targetGrade: "10. Sınıf", title: "Divan Şiirinde Mazmunlar (Kalıp Benzetmeler)", caption: "Divan şairleri sevgilinin boyunu 'servi', kaşını 'keman', kirpiğini 'ok', gözünü 'nergis' mazmunlarıyla ifade etmiştir.", visual: { type: "card", badge: "AYT Edebiyat • Mazmunlar", title: "Divan Şiiri Kalıp Benzetmeleri", bullets: ["Servi (Serv-i revan) → Sevgilinin uzun ve zarif boyu", "Kemân / Hilâl → Sevgilinin yay biçimindeki kaşları", "Ok (Tîr) / Müjgân → Aşığın kalbine saplanan kirpikler", "Bülbül & Gül → Aşık (bülbül) ve Maşuk/Sevgili (gül)"], palette: "rose" } },
  { authorKey: "teacher_edebiyat", areaName: "AYT Edebiyat", targetGrade: "11. Sınıf", title: "Servetifünun Romanının Zirvesi: Halit Ziya Uşaklıgil", caption: "Batılı anlamda ilk modern Türk romanı olan Mai ve Siyah ile Aşk-ı Memnu'nun yazarı Halit Ziya, realizmin güçlü temsilcisidir.", visual: { type: "quote_tip", badge: "AYT Edebiyat • Servetifünun", bigStat: "1897", statLabel: "Mai ve Siyah — Modern Romanın Doğuşu", quote: "Halit Ziya Uşaklıgil, Mai ve Siyah ile Aşk-ı Memnu romanlarında teknik kusursuzluğu ve psikolojik tahlili zirveye taşımıştır.", footer: "Ayşe Kılıç • Edebiyat", palette: "violet" } },
  { authorKey: "teacher_edebiyat", areaName: "AYT Edebiyat", targetGrade: "11. Sınıf", title: "Milli Edebiyat Hikayeciliği: Ömer Seyfettin", caption: "Maupassant tarzı (olay hikayesi) denince akla Ömer Seyfettin, Çehov tarzı (durum hikayesi) denince Memduh Şevket Esendal ve Sait Faik gelir!", visual: { type: "comparison", badge: "AYT Edebiyat • Hikaye", title: "Olay vs Durum Hikayesi", leftTitle: "OLAY HİKAYESİ (Maupassant)", leftItems: ["Serim - Düğüm - Çözüm planı", "Merak unsuru ve çarpıcı son", "Ömer Seyfettin, Refik Halit", "Kaşağı, Yüksek Ökçeler"], rightTitle: "DURUM HİKAYESİ (Çehov)", rightItems: ["Hayattan günlük bir kesit", "Merak veya kesin son yoktur", "Sait Faik, Memduh Şevket", "Semaver, Mendil Altında"], palette: "amber" } },
  { authorKey: "teacher_edebiyat", areaName: "AYT Edebiyat", targetGrade: "12. Sınıf", title: "Cumhuriyet Dönemi Tiyatrosu: İlk Epik ve Absürt Örnekler", caption: "Haldun Taner'in 'Keşanlı Ali Destanı' ilk epik tiyatromuz, Güngör Dilmen'in 'Canlı Maymun Lokantası' ise absürt tiyatro örneğidir.", visual: { type: "card", badge: "AYT Edebiyat • Tiyatro", title: "Türk Tiyatrosunda 4 Önemli Eser", bullets: ["Şair Evlenmesi (Şinasi) → İlk yerli tiyatro (töre komedisi)", "Vatan Yahut Silistre (Namık Kemal) → Sahnelenen ilk tiyatro", "Keşanlı Ali Destanı (Haldun Taner) → İlk epik tiyatro", "Paydos (Cevat Fehmi Başkut) → Yurt dışında sahnelenen ilk oyun"], palette: "teal" } },

  // 6. teacher_fen
  { authorKey: "teacher_fen", areaName: "LGS Fen Bilimleri", targetGrade: "8. Sınıf", title: "DNA Eşlenmesi ve Mutasyon vs Modifikasyon", caption: "Mutasyon genin YAPISINI değiştirir ve üreme hücrelerinde olursa kalıtsaldır; modifikasyon ise genin İŞLEYİŞİNİ değiştirir ve kalıtsal değildir!", visual: { type: "comparison", badge: "8. Sınıf Fen • Kalıtım", title: "Mutasyon vs Modifikasyon", leftTitle: "MUTASYON", leftItems: ["Genin YAPISI değişir", "Üreme hücresindeyse kalıtsal", "Etken kalksa da düzelmez", "Van kedisi gözü, Albinoluk"], rightTitle: "MODİFİKASYON", rightItems: ["Genin İŞLEYİŞİ değişir", "Kesinlikle kalıtsal DEĞİLDİR", "Etken kalkınca eski haline döner", "Çuha çiçeği, bronzlaşma, spor"], palette: "emerald" } },
  { authorKey: "teacher_fen", areaName: "LGS Fen Bilimleri", targetGrade: "8. Sınıf", title: "İklim vs Hava Olayları Farkları", caption: "İklim geniş bölgelerde en az 30-35 yıllık ortalama verilerdir (kesinlik bildirir, Klimatoloji); hava olayları dar alanda günlük tahminlerdir (Meteoroloji).", visual: { type: "comparison", badge: "8. Sınıf Fen • Ünite 1", title: "İklim vs Hava Olayları", leftTitle: "İKLİM (Klimatoloji)", leftItems: ["En az 30-35 yıllık ortalama", "Geniş bölgelerde geçerlidir", "Değişkenliği az, kesinlik taşır", "Uzmanı: Klimatolog"], rightTitle: "HAVA OLAYI (Meteoroloji)", rightItems: ["Günlük veya haftalık tahmin", "Dar bölgelerde anlık değişir", "Yağmur, rüzgar, sis, kırağı", "Uzmanı: Meteorolog"], palette: "sky" } },
  { authorKey: "teacher_fen", areaName: "LGS Fen Bilimleri", targetGrade: "8. Sınıf", title: "Çıkrık, Dişli Çarklar ve Kasnaklar", caption: "Birbirine temas eden dişli çarklar zıt yönde döner; eş merkezli (aynı eksenli) dişliler ise aynı yönde ve eşit tur sayısında döner!", visual: { type: "card", badge: "8. Sınıf Fen • Basit Makineler", title: "Dişli Çarklarda 4 Temel Kural", bullets: ["Temas eden iki dişli birbirine ZIT yönde döner", "Küçük dişli büyük dişliden DAHA FAZLA tur atar", "Tur sayısı × Diş sayısı = Sabittir (n₁·z₁ = n₂·z₂)", "Eş merkezli dişliler AYNI yönde ve AYNI turda döner"], palette: "indigo" } },
  { authorKey: "teacher_fen", areaName: "LGS Fen Bilimleri", targetGrade: "8. Sınıf", title: "Mevsimler ve Gece-Gündüz Süreleri", caption: "21 Mart ve 23 Eylül Ekinoks tarihlerinde dünyanın her yerinde gece ve gündüz süreleri 12'şer saatle eşittir!", visual: { type: "timeline", badge: "8. Sınıf Fen • 4 Özel Tarih", title: "Dünya'nın Güneş Karşısındaki 4 Tarihi", steps: [{ stepTitle: "21 Haziran (Yaz Gündönümü)", desc: "KYK'da en uzun gündüz; Güneş ışınları Yengeç Dönencesi'ne dik" }, { stepTitle: "23 Eylül (Sonbahar Ekinoksu)", desc: "Tüm dünyada 12 saat gece - 12 saat gündüz eşitliği" }, { stepTitle: "21 Aralık (Kış Gündönümü)", desc: "KYK'da en uzun gece; Güneş ışınları Oğlak Dönencesi'ne dik" }, { stepTitle: "21 Mart (İlkbahar Ekinoksu)", desc: "Ekvator'a dik açı, tüm dünyada gece-gündüz eşitliği" }], palette: "amber" } },
  { authorKey: "teacher_fen", areaName: "LGS Fen Bilimleri", targetGrade: "8. Sınıf", title: "Asit Yağmurları ve Çevreye Etkileri", caption: "Fosil yakıtların yanmasıyla oluşan SO₂ ve NO₂ gazları su buharıyla birleşip asit yağmuruna dönüşür; ormanlara, toprağa ve tarihi eserlere zarar verir.", visual: { type: "card", badge: "8. Sınıf Fen • Çevre", title: "Asit Yağmurlarını Önlemenin 4 Yolu", bullets: ["Fosil yakıt yerine güneş ve rüzgar gibi yenilenebilir enerji", "Fabrika bacalarına filtre takılması", "Toplu taşıma ve elektrikli araçların yaygınlaşması", "Ağaçlandırma ve orman varlığının korunması"], palette: "teal" } },

  // 7. teacher_fizik
  { authorKey: "teacher_fizik", areaName: "YKS Fizik", targetGrade: "10. Sınıf", title: "Kaldırma Kuvveti (Arşimet Prensibi)", caption: "Sıvı içine bırakılan cisme etki eden kaldırma kuvveti, yerini değiştirdiği sıvının ağırlığına eşittir (F_k = V_batan · d_sıvı · g). Yüzen ve askıda kalan cisimlerde F_k = G!", visual: { type: "formula", badge: "TYT Fizik • Kaldırma Kuvveti", title: "Yüzen, Askıda ve Batan Cisimler", formulas: [{ label: "Kaldırma Kuvveti", expr: "F_k = V_batan · d_sıvı · g" }, { label: "Yüzen Cisim (d_cisim < d_sıvı)", expr: "F_k = G   (Ağırlığına eşit!)" }, { label: "Askıda Kalan (d_cisim = d_sıvı)", expr: "F_k = G   (Tamamı batar)" }, { label: "Batan Cisim (d_cisim > d_sıvı)", expr: "F_k < G   (F_k + N = G)" }], note: "Yüzen ve askıda kalan cisimler kendi ağırlıkları kadar sıvı taşırır!", palette: "sky" } },
  { authorKey: "teacher_fizik", areaName: "YKS Fizik", targetGrade: "10. Sınıf", title: "Optik: Snell Kırılma Yasası ve Tam Yansıma", caption: "Işık az yoğun ortamdan çok yoğun ortama geçerken normale yaklaşarak kırılır; çok yoğun ortamdan az yoğun ortama geçerken normalden uzaklaşır.", visual: { type: "comparison", badge: "TYT Fizik • Optik", title: "Az Yoğundan Çoğa vs Çoktan Aza", leftTitle: "AZ YOĞUN → ÇOK YOĞUN", leftItems: ["Işık NORMALE YAKLAŞIR", "Işığın hızı azalır (v₁ > v₂)", "Daima kırılma gerçekleşir", "Örn: Havadan suya geçiş"], rightTitle: "ÇOK YOĞUN → AZ YOĞUN", rightItems: ["Işık NORMALDEN UZAKLAŞIR", "Işığın hızı artar", "Sınır açısından büyükse TAM YANSIMA", "Fiber optik kablolar bu ilkeyle çalışır"], palette: "indigo" } },
  { authorKey: "teacher_fizik", areaName: "YKS Fizik", targetGrade: "10. Sınıf", title: "Elektriksel Güç, Enerji ve Lamba Parlaklığı", caption: "Bir lambanın parlaklığı doğrudan harcadığı elektriksel güce (P = I²·R = V²/R) bağlıdır. Özdeş lambalarda gerilimi büyük olan daha parlak yanar!", visual: { type: "solved_example", badge: "TYT Fizik • Lambalar", title: "Elektriksel Güç ve Enerji Hesabı", question: "Direnci 4 Ω olan bir ütüden 5 A akım geçmektedir. Ütünün gücü kaç Watt'tır?", steps: ["Güç formülünü seç: P = I² · R", "Verilenleri yerine yaz: P = 5² × 4", "Hesapla: 25 × 4 = 100 Watt"], answer: "P = 100 Watt (0,1 kW)", palette: "amber" } },
  { authorKey: "teacher_fizik", areaName: "AYT Fizik", targetGrade: "11. Sınıf", title: "Faraday İndüksiyon Yasası ve Lenz Kuralı", caption: "Bir devrede indüksiyon EMK'sı oluşması için manyetik akının (Φ = B·A·cos α) ZAMANLA DEĞİŞMESİ şarttır!", visual: { type: "quote_tip", badge: "AYT Fizik • Manyetizma", bigStat: "ΔΦ/Δt", statLabel: "Manyetik akı değişmiyorsa akım oluşmaz", quote: "İndüksiyon akımı manyetik akının kendisinden değil, manyetik akıdaki DEĞİŞİMDEN doğar ve kendini doğuran sebebe karşı koyar (Lenz).", footer: "Caner Özkan • Fizik", palette: "violet" } },
  { authorKey: "teacher_fizik", areaName: "AYT Fizik", targetGrade: "12. Sınıf", title: "Modern Fizik: Fotoelektrik Olay (Einstein)", caption: "Bir metalden elektron koparabilmek için gelen fotonun enerjisi metalin bağlanma (eşik) enerjisinden büyük olmalıdır (E_foton = E_bağlanma + E_kinetik).", visual: { type: "formula", badge: "AYT Fizik • Modern Fizik", title: "Einstein Fotoelektrik Denklemi", formulas: [{ label: "Fotonun Enerjisi", expr: "E_foton = h · f = h · c / λ" }, { label: "Fotoelektrik Denklemi", expr: "E_foton = E₀ + E_k(max)" }, { label: "Kesme Potansiyeli", expr: "E_k(max) = e · V_kesme" }, { label: "Işık Şiddeti (Foton Sayısı)", expr: "Kopan elektron SAYISINI artırır (E_k değişmez)" }], note: "Kopan elektronun kinetik enerjisi ışığın şiddetine DEĞİL, frekansına bağlıdır!", palette: "slate" } },

  // 8. teacher_kimya
  { authorKey: "teacher_kimya", areaName: "YKS Kimya", targetGrade: "9. Sınıf", title: "Kimyasal Türler Arası Etkileşimler (Güçlü vs Zayıf)", caption: "Güçlü etkileşimler (İyonik, Kovalent, Metalik) atomları bir arada tutar; zayıf etkileşimler (Hidrojen bağı, Van der Waals) ise moleküller arasındadır ve hal değişiminde kopar.", visual: { type: "comparison", badge: "TYT Kimya • Etkileşimler", title: "Güçlü vs Zayıf Etkileşimler", leftTitle: "GÜÇLÜ (Atomlar Arası)", leftItems: ["İyonik, Kovalent, Metalik bağ", "Bağ enerjisi > 40 kJ/mol", "Kimyasal özellik belirler", "Kimyasal tepkimede kopar"], rightTitle: "ZAYIF (Moleküller Arası)", rightItems: ["Hidrojen bağı, Dipol-dipol, London", "Bağ enerjisi < 40 kJ/mol", "Erime ve kaynama noktasını belirler", "Hal değişiminde (fiziksel) kopar"], palette: "teal" } },
  { authorKey: "teacher_kimya", areaName: "YKS Kimya", targetGrade: "10. Sınıf", title: "Koligatif Özellikler: Kaynama Noktası Yükselmesi", caption: "Suya tuz veya şeker gibi uçucu olmayan bir katı eklendiğinde çözeltinin kaynama noktası YÜKSELİR, donma noktası ise DÜŞER!", visual: { type: "card", badge: "TYT Kimya • Çözeltiler", title: "Çözeltilerde 3 Koligatif Özellik", bullets: ["Uçucu olmayan katı eklenince Kaynama Noktası ARTAR", "Donma Noktası DÜŞER (kışın yollara tuz dökülmesi!)", "Buhar Basıncı DÜŞER (tanecikler arası çekim arttığı için)", "Değişim miktarı toplam iyon/tanecik derişimiyle orantılıdır"], palette: "sky" } },
  { authorKey: "teacher_kimya", areaName: "AYT Kimya", targetGrade: "11. Sınıf", title: "Çözünürlük Dengesi (Kçç) Hesaplamaları", caption: "Az çözünen iyonik katıların doygun çözeltisinde iyon derişimlerinin çarpımı Kçç sabitini verir.", visual: { type: "solved_example", badge: "AYT Kimya • Çözünürlük", title: "Kçç Değerinden Molar Çözünürlük", question: "25°C'de AgCl katısının Kçç = 4,0 × 10⁻¹⁰ ise saf sudaki molar çözünürlüğü nedir?", steps: ["Dengede iyonlaşmayı yaz: AgCl(k) ⇌ Ag⁺(suda) + Cl⁻(suda)", "Çözünürlüğe s dersek: [Ag⁺] = s, [Cl⁻] = s", "Kçç = s · s = s² = 4,0 × 10⁻¹⁰ → √(4,0 × 10⁻¹⁰) alınır"], answer: "s = 2,0 × 10⁻⁵ M", palette: "emerald" } },
  { authorKey: "teacher_kimya", areaName: "AYT Kimya", targetGrade: "12. Sınıf", title: "Elektrokimyasal Piller: Anot (Yükseltgenme) vs Katot (İndirgenme)", caption: "'KİMYA' kodlamasını unutmayın: Katotta İndirgenme, Anotta Yükseltgenme olur! Elektronlar dış devrede daima Anot'tan Katot'a akar.", visual: { type: "quote_tip", badge: "AYT Kimya • Elektrokimya", bigStat: "KİMYA", statLabel: "Katotta İndirgenme • Anotta Yükseltgenme", quote: "Galvanik hücrede elektronlar dış devrede daima ANOT'tan KATOT'a akar; tuz köprüsünde ise anyonlar anota, katyonlar katota gider.", footer: "Burak Ertaş • Kimya", palette: "indigo" } },
  { authorKey: "teacher_kimya", areaName: "AYT Kimya", targetGrade: "12. Sınıf", title: "Hidrokarbonlar: Alkan, Alken ve Alkin Genel Formülleri", caption: "Tekli bağ içeren Alkanlar (CₙH₂ₙ₊₂), çift bağ içeren Alkenler (CₙH₂ₙ) ve üçlü bağ içeren Alkinler (CₙH₂ₙ₋₂) organik kimyanın temelidir.", visual: { type: "formula", badge: "AYT Organik • Hidrokarbonlar", title: "Alkan, Alken, Alkin Genel Formülleri", formulas: [{ label: "Alkanlar (Doymuş, tekli bağ)", expr: "CₙH₂ₙ₊₂   (sp³ hibritleşmesi)" }, { label: "Alkenler (En az bir çift bağ)", expr: "CₙH₂ₙ     (sp² hibritleşmesi)" }, { label: "Alkinler (En az bir üçlü bağ)", expr: "CₙH₂ₙ₋₂   (sp hibritleşmesi)" }, { label: "Bromlu Suyun Rengini Giderenler", expr: "Alken ve Alkinler (Katılma tepkimesi)" }], note: "Alkanlar doymuş oldukları için katılma tepkimesi vermez, yer değiştirme verir!", palette: "violet" } },

  // 9. teacher_biyoloji
  { authorKey: "teacher_biyoloji", areaName: "YKS Biyoloji", targetGrade: "9. Sınıf", title: "Enzimlerin Çalışma Hızına Etki Eden Faktörler", caption: "Enzimler protein yapılı olduğu için yüksek sıcaklıkta (genelde >55°C) yapıları bozulur (denatürasyon) ve geri dönüşümsüz çalışmayı durdurur!", visual: { type: "card", badge: "TYT Biyoloji • Enzimler", title: "Enzim Kinetiğinde 4 Kritik Nokta", bullets: ["Optimum sıcaklık (~36°C) en yüksek hızı sağlar; 0°C'de bozulmaz, durur", "Yüksek sıcaklıkta denatüre olur, soğutulsa da tekrar çalışmaz", "Su oranı %15'in altındaysa enzimler çalışmaz (reçel/kurutma)", "Substrat yüzeyi arttıkça tepkime hızı artar"], palette: "emerald" } },
  { authorKey: "teacher_biyoloji", areaName: "YKS Biyoloji", targetGrade: "9. Sınıf", title: "Hücre Zarından Madde Geçişleri: Pasif vs Aktif Taşıma", caption: "Pasif taşımada (difüzyon, osmoz) madde çok yoğun ortamdan az yoğun ortama ATP harcanmadan geçer; aktif taşımada ise ATP harcanır ve canlı hücre şarttır!", visual: { type: "comparison", badge: "TYT Biyoloji • Hücre", title: "Pasif Taşıma vs Aktif Taşıma", leftTitle: "PASİF TAŞIMA", leftItems: ["Çok yoğundan az yoğuna geçiş", "ATP harcanmaz", "Canlı ve cansız ortamda olur", "Difüzyon ve Osmoz"], rightTitle: "AKTİF TAŞIMA", rightItems: ["Az yoğundan çok yoğuna geçiş", "Kesinlikle ATP harcanır", "Sadece CANLI hücrede gerçekleşir", "Enzim ve taşıyıcı protein görevli"], palette: "teal" } },
  { authorKey: "teacher_biyoloji", areaName: "AYT Biyoloji", targetGrade: "11. Sınıf", title: "Bağışıklık Sistemi: Doğal vs Kazanılmış Bağışıklık", caption: "Aşı aktif bağışıklık sağlar ve koruyucudur (sağlıklı kişiye yapılır); serum ise hazır antikor içerir, pasif bağışıklık sağlar ve tedavi edicidir.", visual: { type: "comparison", badge: "AYT Biyoloji • Bağışıklık", title: "Aşı (Aktif) vs Serum (Pasif)", leftTitle: "AŞI (Aktif Bağışıklık)", leftItems: ["Zayıflatılmış antijen içerir", "Sağlıklı kişiye koruyucu amaçlı", "Etkisi uzun sürelidir (hafıza hücresi)", "Bağışıklık geç gelişir"], rightTitle: "SERUM (Pasif Bağışıklık)", rightItems: ["Hazır antikor içerir", "Hasta kişiye tedavi amaçlı", "Etkisi kısa sürelidir", "Anında koruma sağlar"], palette: "rose" } },
  { authorKey: "teacher_biyoloji", areaName: "AYT Biyoloji", targetGrade: "12. Sınıf", title: "Bitki Hormonları: Oksin, Giberellin, Absisik Asit", caption: "Oksin ve Giberellin büyümeyi teşvik ederken; Absisik Asit (ABA) ve Etilen yaşlanmayı, yaprak dökümünü ve tohum uyku halini (dormansi) düzenler.", visual: { type: "card", badge: "AYT Biyoloji • Bitki Biyolojisi", title: "Bitki Hormonlarının Temel Görevleri", bullets: ["Oksin: Hücre uzaması, fototropizma (ışığa yönelim)", "Giberellin: Gövde uzaması ve tohum çimlenmesi", "Sitokinin: Hücre bölünmesi ve yaşlanmayı geciktirme", "Absisik Asit (ABA): Stres hormonu, stomaların kapanması"], palette: "amber" } },
  { authorKey: "teacher_biyoloji", areaName: "YKS Biyoloji", targetGrade: "10. Sınıf", title: "Kalıtım: Eş Baskınlık ve Çok Alellilik (Kan Grupları)", caption: "İnsanda ABO kan grubu sisteminde A ve B alelleri 0 aleline tam baskın, A ile B birbirine EŞ BASKINDIR!", visual: { type: "solved_example", badge: "TYT Biyoloji • Kalıtım", title: "Kan Grubu Çaprazlama Örneği", question: "A0 ve B0 genotipli anne-babanın 00 (0 grubu) çocuklarının olma olasılığı kaçtır?", steps: ["Çaprazlamayı yaz: A0 × B0", "Olası genotipler: AB, A0, B0, 00 (4 farklı durum)", "00 genotipi 4 durumdan 1'idir: 1/4"], answer: "%25 (1/4 olasılık)", palette: "indigo" } },

  // 10. teacher_tarih
  { authorKey: "teacher_tarih", areaName: "YKS Tarih", targetGrade: "9. Sınıf", title: "Anadolu Selçuklu Devleti ve Ticareti Geliştirme Politikası", caption: "Anadolu Selçukluları ticareti canlandırmak için kervansaraylar yapmış, Sinop-Alanya gibi limanları fethetmiş ve ilk kez 'Devlet Sigortacılığı' sistemini uygulamıştır!", visual: { type: "card", badge: "TYT-AYT Tarih • Anadolu Selçuklu", title: "Selçuklu'da Ticaret & Kültür Hamleleri", bullets: ["Kervansaraylar: Tüccarların 3 gün ücretsiz konaklaması", "Devlet Sigortacılığı: Zarar gören tüccarın malının karşılanması", "Ahilik Teşkilatı: Esnaf dayanışması, kalite ve mesleki eğitim", "Medreseler: Cacabey (Astronomi) ve Gevher Nesibe (Tıp)"], palette: "amber" } },
  { authorKey: "teacher_tarih", areaName: "YKS Tarih", targetGrade: "11. Sınıf", title: "17. ve 18. Yüzyıl Osmanlı Islahatları", caption: "17. yüzyılda ıslahatlar yüzeysel ve kişi/baskı odaklıyken (Batı örnek alınmadı), 18. yüzyılda (Lale Devri'nden itibaren) Batı'nın üstünlüğü kabul edilip örnek alındı.", visual: { type: "comparison", badge: "TYT-AYT Tarih • Islahatlar", title: "17. Yüzyıl vs 18. Yüzyıl Islahatları", leftTitle: "17. YÜZYIL (Duraklama)", leftItems: ["Batı kesinlikle örnek alınmadı", "Kanuni dönemi örnek alındı", "Kişilere bağlı kaldı, baskıyla uygulandı", "Genç Osman, IV. Murat, Tarhuncu"], rightTitle: "18. YÜZYIL (Gerileme)", rightItems: ["Batı ilk kez örnek alındı!", "Lale Devri (İlk matbaa, çiçek aşısı)", "Askeri teknik okullar (Mühendishane)", "III. Selim (Nizam-ı Cedid)"], palette: "indigo" } },
  { authorKey: "teacher_tarih", areaName: "LGS İnkılap Tarihi", targetGrade: "8. Sınıf", title: "Trablusgarp ve Balkan Savaşlarının Sonuçları", caption: "Trablusgarp Savaşı sonrası Uşi Antlaşması ile Kuzey Afrika'daki son toprağımızı kaybettik; Balkan Savaşları sonrası ise Edirne'yi geri aldık.", visual: { type: "timeline", badge: "İnkılap Tarihi • 1911-1913", title: "I. Dünya Savaşı Öncesi Kritik Savaşlar", steps: [{ stepTitle: "1911-1912: Trablusgarp Savaşı", desc: "Mustafa Kemal gazeteci 'Şerif' kimliğiyle Derne ve Tobruk'ta savaştı" }, { stepTitle: "1912: Uşi Antlaşması", desc: "Trablusgarp İtalya'ya bırakıldı, 12 Ada geçici İtalya'ya verildi" }, { stepTitle: "1912-1913: I. Balkan Savaşı", desc: "Orduda siyaset çekişmesi nedeniyle Midye-Enez hattına çekildik" }, { stepTitle: "1913: II. Balkan Savaşı", desc: "Balkan devletleri arası çatışmadan yararlanıp Edirne ve Kırklareli'ni geri aldık" }], palette: "rose" } },
  { authorKey: "teacher_tarih", areaName: "LGS İnkılap Tarihi", targetGrade: "8. Sınıf", title: "Kurtuluş Savaşı Batı Cephesi Savaşları", caption: "I. İnönü, II. İnönü, Kütahya-Eskişehir, Sakarya ve Büyük Taarruz Batı Cephesi'ndeki 5 büyük muharebedir; tümünü düzenli ordu yapmıştır.", visual: { type: "timeline", badge: "LGS İnkılap • Batı Cephesi", title: "Batı Cephesi 5 Büyük Muharebe", steps: [{ stepTitle: "I. ve II. İnönü (1921)", desc: "Düzenli ordunun ilk zaferleri; Teşkilat-ı Esasiye ve İstiklal Marşı" }, { stepTitle: "Kütahya-Eskişehir (1921)", desc: "Ordu Sakarya'nın doğusuna çekildi; Tekalif-i Milliye Emirleri çıkarıldı" }, { stepTitle: "Sakarya Meydan Savaşı (1921)", desc: "1683'ten beri süren geri çekilme bitti! Kars ve Ankara Antlaşmaları" }, { stepTitle: "Büyük Taarruz (1922)", desc: "Batı Anadolu tamamen kurtarıldı, Mudanya Ateşkesi imzalandı" }], palette: "teal" } },
  { authorKey: "teacher_tarih", areaName: "YKS Tarih", targetGrade: "12. Sınıf", title: "Soğuk Savaş Dönemi: NATO ve Varşova Paktı", caption: "II. Dünya Savaşı sonrası dünya ABD öncülüğünde Batı Bloku (NATO) ve SSCB öncülüğünde Doğu Bloku (Varşova Paktı) olarak iki kutba ayrıldı.", visual: { type: "card", badge: "AYT Tarih • Çağdaş Dünya", title: "Soğuk Savaşın 4 Önemli Gelişmesi", bullets: ["Truman Doktrini & Marshall Planı: ABD'nin ekonomik-askeri desteği", "NATO (1949): Batı Bloku savunma ittifakı (Türkiye 1952'de üye)", "Varşova Paktı (1955): SSCB'nin NATO'ya karşı kurduğu blok", "Bağlantısızlar Hareketi: İki bloka da katılmayan ülkeler (Bandung)"], palette: "slate" } },

  // 11. teacher_cografya
  { authorKey: "teacher_cografya", areaName: "YKS Coğrafya", targetGrade: "9. Sınıf", title: "İzohips (Eş Yükselti Eğrisi) Haritalarını Okuma", caption: "İzohipslerin sıklaştığı yerde eğim artar (dik yamaç), seyrekleştiği yerde eğim azalır; V şeklindeki kıvrım akarsu vadisini gösterir!", visual: { type: "card", badge: "TYT Coğrafya • İzohipsler", title: "İzohips Haritasında 4 Temel Kural", bullets: ["Deniz kıyısı çizgisi her zaman 0 metre izohipsidir", "Eğriler birbirini ASLA kesmez", "Akarsuyun iki yanındaki ilk izohipslerin yükseltisi eşittir", "İki tepe arasındaki alçak geçide BOYUN denir"], palette: "emerald" } },
  { authorKey: "teacher_cografya", areaName: "YKS Coğrafya", targetGrade: "10. Sınıf", title: "Türkiye'nin Gölleri ve Oluşum Türleri", caption: "Van Gölü volkanik set (ve tektonik), Tuz Gölü tektonik, Salda karstik, Tortum ve Abant ise heyelan set gölüdür!", visual: { type: "card", badge: "TYT Coğrafya • Türkiye Gölleri", title: "Oluşumuna Göre Türkiye Gölleri", bullets: ["Tektonik: Tuz Gölü, Beyşehir, Eğirdir, Sapanca, İznik", "Karstik: Salda, Kestel, Avlan, Suğla (Akdeniz ağırlıklı)", "Volkanik Set: Van Gölü, Erçek, Nazik, Çıldır", "Heyelan Set: Tortum, Sera, Abant, Yedigöller (Karadeniz)"], palette: "sky" } },
  { authorKey: "teacher_cografya", areaName: "YKS Coğrafya", targetGrade: "10. Sınıf", title: "Erozyon vs Heyelan Farkı", caption: "Erozyon kurak/bitki örtüsüz alanlarda toprağın üst kısmının yavaşça süpürülmesidir; heyelan ise bol yağışlı eğimli yamaçlarda toprağın kütlece kaymasıdır.", visual: { type: "comparison", badge: "TYT Coğrafya • Doğa", title: "Erozyon vs Heyelan", leftTitle: "EROZYON", leftItems: ["Kurak ve yarı kurak bölgelerde", "İç Anadolu & Güneydoğu'da yoğun", "Ağaçlandırma ile ÖNLENEBİLİR", "Toprağın verimli üst kısmı gider"], rightTitle: "HEYELAN", rightItems: ["Yağışlı, eğimli ve killi arazide", "Doğu Karadeniz'de en sık görülür", "Ağaç dikmekle tamamen önlenemez", "Büyük toprak kütlesi aniden kayar"], palette: "amber" } },
  { authorKey: "teacher_cografya", areaName: "YKS Coğrafya", targetGrade: "11. Sınıf", title: "Dünya Ticaretinin Kalbi: Önemli Boğaz ve Kanallar", caption: "Süveyş ve Panama insan yapımı KANALLARDIR; Cebelitarık, Hürmüz, Malakka ve İstanbul ise doğal BOĞAZLARDIR.", visual: { type: "card", badge: "TYT-AYT Coğrafya • Ulaşım", title: "4 Stratejik Su Yolu", bullets: ["Süveyş Kanalı (Mısır): Akdeniz ile Kızıldeniz'i birleştirir (Ümit Burnu'nu kısalttı)", "Panama Kanalı: Atlas ve Büyük Okyanus'u birbirine bağlar", "Hürmüz Boğazı: Basra Körfezi petrolünün dünyaya çıkış kapısı", "Cebelitarık Boğazı: Akdeniz'i Atlas Okyanusu'na bağlar"], palette: "indigo" } },
  { authorKey: "teacher_cografya", areaName: "YKS Coğrafya", targetGrade: "12. Sınıf", title: "Türkiye'de Çıkarılan Başlıca Madenler", caption: "Dünya bor rezervlerinin %70'inden fazlası Türkiye'dedir (Balıkesir-Kütahya-Eskişehir); bakır Karadeniz'de (Murgul-Küre), demir ise Sivas Divriği ve Malatya Hekimhan'dadır.", visual: { type: "quote_tip", badge: "AYT Coğrafya • Madenler", bigStat: "%72", statLabel: "Dünya bor rezervinde Türkiye'nin payı", quote: "Bor madeni Balıkesir, Kütahya, Eskişehir ve Bursa çevresinden çıkarılır; Türkiye dünya rezervlerinde açık ara 1. sıradadır.", footer: "Gamze Öztürk • Coğrafya", palette: "teal" } },

  // 12. teacher_ingilizce
  { authorKey: "teacher_ingilizce", areaName: "9-12. Sınıf İngilizce", targetGrade: "11. Sınıf", title: "Reported Speech (Dolaylı Anlatım) Zaman Kayması", caption: "Birinin sözünü aktarırken fiil bir derece geçmişe kayar: 'I am tired' → He said (that) he WAS tired; 'will' → 'would' olur.", visual: { type: "formula", badge: "İngilizce • Reported Speech", title: "Dolaylı Anlatımda Zaman Dönüşümleri", formulas: [{ label: "Present Simple → Past Simple", expr: "'I study' → He said he studied" }, { label: "Present Cont. → Past Cont.", expr: "'I am reading' → She said she was reading" }, { label: "will / can → would / could", expr: "'I will help' → He said he would help" }, { label: "Zaman Zarfı Değişimi", expr: "today → that day  |  tomorrow → the next day" }], note: "Genel bilimsel gerçekler aktarılırken zaman kayması yapılmaz!", palette: "sky" } },
  { authorKey: "teacher_ingilizce", areaName: "9-12. Sınıf İngilizce", targetGrade: "10. Sınıf", title: "Gerund (V-ing) vs Infinitive (to + V1)", caption: "Enjoy, avoid, mind, suggest fiillerinden sonra V-ing (Gerund); want, decide, hope, promise fiillerinden sonra ise 'to + V1' (Infinitive) gelir!", visual: { type: "comparison", badge: "İngilizce • Gerund & Infinitive", title: "V-ing Alanlar vs to + V1 Alanlar", leftTitle: "GERUND (V-ing)", leftItems: ["enjoy, love, hate, mind", "avoid, finish, suggest, keep", "Tüm edatlardan sonra (in, on, at, for)", "Örn: I enjoy reading books."], rightTitle: "INFINITIVE (to + V1)", rightItems: ["want, need, hope, plan", "decide, promise, refuse, learn", "Sıfatlardan sonra (happy to see)", "Örn: She decided to study harder."], palette: "violet" } },
  { authorKey: "teacher_ingilizce", areaName: "9-12. Sınıf İngilizce", targetGrade: "11. Sınıf", title: "Zıtlık Bağlaçları: Although vs Despite / In Spite Of", caption: "Although ve Even though ardından TAM CÜMLE (özne+yüklem) alır; Despite ve In spite of ise ardından İSİM veya V-ing alır!", visual: { type: "solved_example", badge: "İngilizce • Bağlaçlar", title: "Although vs Despite Seçimi", question: "'____ the heavy rain, they played football.' boşluğa hangisi gelmelidir?", steps: ["Boşluktan sonraki yapıya bak: 'the heavy rain' (bir isim tamlaması, fiil yok!)", "Although + tam cümle ister (burada cümle yok ✗)", "Despite / In spite of + isim öbeği alır (✓)"], answer: "Despite (veya In spite of)", palette: "teal" } },
  { authorKey: "teacher_ingilizce", areaName: "5-8. Sınıf İngilizce", targetGrade: "7. Sınıf", title: "Comparatives & Superlatives (Karşılaştırma & En Üstünlük)", caption: "Kısa sıfatlara '-er / -est' (taller / the tallest), uzun sıfatlara ise 'more / the most' (more beautiful / the most beautiful) getirilir!", visual: { type: "card", badge: "İngilizce • Sıfatlar", title: "Karşılaştırmada 4 Temel Kural", bullets: ["Tek heceli sıfat: fast → faster than → the fastest", "Çok heceli sıfat: expensive → more expensive → the most expensive", "Düzensiz sıfatlar: good → better → the best", "Düzensiz sıfatlar: bad → worse → the worst"], palette: "amber" } },
  { authorKey: "teacher_ingilizce", areaName: "5-8. Sınıf İngilizce", targetGrade: "8. Sınıf", title: "Question Tags (Eklenti Soruları): ... değil mi?", caption: "Ana cümle OLUMLU ise eklenti sorusu OLUMSUZ ('You like math, don't you?'); ana cümle OLUMSUZ ise eklenti OLUMLU olur!", visual: { type: "quote_tip", badge: "İngilizce • Question Tags", bigStat: "(+) → (-)", statLabel: "Ters kutuplu eklenti sorusu kuralı", quote: "'She is coming, isn't she?' ve 'They didn't call, did they?' — Cümle olumluysa tag olumsuz, olumsuzsa tag olumlu kurulur!", footer: "Melis Korkmaz • İngilizce", palette: "rose" } },

  // 13. teacher_almanca
  { authorKey: "teacher_almanca", areaName: "9-12. Sınıf Almanca", targetGrade: "10. Sınıf", title: "Ayrılabilen Fiiller (Trennbare Verben)", caption: "an-, auf-, ein-, mit-, vor- ön ekleriyle başlayan fiillerde çekimlenen kök 2. sırada kalır, ön ek ise cümlenin EN SONUNA gider! (Ich stehe um 7 Uhr AUF.)", visual: { type: "solved_example", badge: "Almanca • Fiil Yapısı", title: "Ayrılabilen Fiil Cümle Kurulumu", question: "'aufstehen' (uyanmak) fiiliyle 'Ben saat 7'de uyanıyorum' cümlesini kurun.", steps: ["Fiili ayır: ön ek 'auf' + ana fiil 'stehen'", "Ana fiili 'ich' ile çekip 2. sıraya koy: 'Ich stehe...'", "Ön eki cümlenin en sonuna gönder: '...um 7 Uhr auf.'"], answer: "Ich stehe um 7 Uhr auf.", palette: "indigo" } },
  { authorKey: "teacher_almanca", areaName: "5-8. Sınıf Almanca", targetGrade: "7. Sınıf", title: "İyelik Zamirleri: mein, dein, sein, ihr", caption: "Almancada iyelik sözcüğü (benim: mein, senin: dein) ismin artikeline göre sonuna '-e' alır: 'mein Vater' ama 'meine Mutter'!", visual: { type: "formula", badge: "Almanca • İyelik", title: "mein / dein Kullanım Tablosu", formulas: [{ label: "der / das (Eril & Nötr)", expr: "mein Bruder  |  mein Buch" }, { label: "die (Dişil)", expr: "mein-e Schwester  |  dein-e Tasche" }, { label: "die (Çoğul)", expr: "mein-e Freunde  |  unser-e Bücher" }, { label: "Kişilere Göre Kökler", expr: "ich→mein | du→dein | er→sein | sie→ihr" }], note: "İsmin artikeli 'die' (dişil veya çoğul) ise iyelik kelimesinin sonuna -e ekle!", palette: "amber" } },
  { authorKey: "teacher_almanca", areaName: "9-12. Sınıf Almanca", targetGrade: "11. Sınıf", title: "Emir Kipi (Imperativ) Nasıl Kurulur?", caption: "Tekil sen (du) için emir verirken '-st' ekini ve 'du' zamirini atarız: 'Du lernst' → 'Lern!' veya 'Lerne!'", visual: { type: "card", badge: "Almanca • Imperativ", title: "3 Kişi İçin Emir Kipi", bullets: ["du (Tekil): 'Komm her!' / 'Sprich langsam!'", "ihr (Çoğul siz): 'Kommt her!' / 'Macht die Hausaufgaben!'", "Sie (Nezaket): 'Kommen Sie bitte!' / 'Sprechen Sie!'", "sein fiili düzensizdir: Sei ruhig! / Seien Sie ruhig!"], palette: "teal" } },
  { authorKey: "teacher_almanca", areaName: "9-12. Sınıf Almanca", targetGrade: "12. Sınıf", title: "Konjunktiv II (Dilek / Nezaket Kipi): würde + Infinitiv", caption: "Kibar bir ricada bulunurken veya hayal kurarken 'Ich würde gern...' ya da 'Könnten Sie mir helfen?' ifadelerini kullanırız.", visual: { type: "card", badge: "Almanca • Konjunktiv II", title: "Nezaket ve Dilek İfadeleri", bullets: ["Ich möchte... / Ich hätte gern... (İsterdim / Rica etsem)", "Könnten Sie bitte...? (Acaba ... yapabilir miydiniz?)", "Ich würde gern nach Berlin fahren. (Gitmek isterdim)", "Wenn ich Zeit hätte, würde ich lesen. (Vaktim olsaydı...)"], palette: "violet" } },
  { authorKey: "teacher_almanca", areaName: "5-8. Sınıf Almanca", targetGrade: "6. Sınıf", title: "Almancada Haftanın Günleri ve Aylar", caption: "Almancada günlerin, ayların ve mevsimlerin tamamının artikeli 'der'dir ve tüm isimler gibi cümle içinde BÜYÜK harfle başlar!", visual: { type: "quote_tip", badge: "Almanca • Kelime Bilgisi", bigStat: "DER", statLabel: "Günler, aylar ve mevsimlerin artikeli", quote: "Montag, Dienstag, Mittwoch... Almancada tüm günler, aylar ve mevsimler 'der' artikeli alır ve cümle içinde daima büyük harfle yazılır!", footer: "Hakan Uzun • Almanca", palette: "sky" } },

  // 14. teacher_felsefe
  { authorKey: "teacher_felsefe", areaName: "YKS Felsefe", targetGrade: "11. Sınıf", title: "Orta Çağ İslam Felsefesi: Farabi ve İbn Sina", caption: "Farabi 'Muallim-i Sani' (İkinci Öğretmen) unvanıyla siyaset ve mantıkta, İbn Sina ise tıp ve varlık felsefesinde (Zorunlu-Mümkün Varlık) çığır açmıştır.", visual: { type: "card", badge: "11. Sınıf Felsefe • İslam Felsefesi", title: "İslam Felsefesinin 4 Büyük İsmi", bullets: ["El-Kindi: İlk İslam filozofu; felsefe ile dini uzlaştırdı", "Farabi: 'Erdemli Şehir' (El-Medinetü'l Fazıla) ve Muallim-i Sani", "İbn Sina: 'El-Kanun fi't-Tıb' ve Zorunlu Varlık ayrımı", "İbn Rüşd: Akıl-vahiy uyumu, Batı'yı derinden etkiledi"], palette: "emerald" } },
  { authorKey: "teacher_felsefe", areaName: "YKS Felsefe", targetGrade: "11. Sınıf", title: "Varoluşçuluk (Egzistansiyalizm): 'Varoluş Özden Önce Gelir'", caption: "Jean-Paul Sartre'a göre insan önce dünyaya gelir (var olur), ardından kendi özgür seçimleriyle kim olacağını (özünü) kendisi inşa eder.", visual: { type: "quote_tip", badge: "20. Yüzyıl Felsefesi • Sartre", bigStat: "ÖZGÜR", statLabel: "İnsan kendi seçimlerinin toplamıdır", quote: "Varoluş özden önce gelir: İnsan önce vardır, sonra yaptığı özgür seçimlerle kendi değerini ve kimliğini kendisi oluşturur.", footer: "Pelin Eren • Felsefe", palette: "rose" } },
  { authorKey: "teacher_felsefe", areaName: "YKS Felsefe", targetGrade: "10. Sınıf", title: "Sanat Felsefesi: Güzel, Estetik ve Mimesis", caption: "Platon ve Aristoteles sanatı doğanın taklidi (mimesis) olarak görürken; Kant güzelin 'çıkarsız bir hoşlanma' olduğunu savunur.", visual: { type: "comparison", badge: "TYT Felsefe • Sanat", title: "Taklit (Mimesis) vs Yaratma", leftTitle: "TAKLİT KURAMI", leftItems: ["Sanat doğanın yansıtılmasıdır", "Platon (İdeaların taklidi)", "Aristoteles (Katarsis / Arınma)", "Gerçekliğe benzerlik önemlidir"], rightTitle: "YARATMA KURAMI", rightItems: ["Sanatçının özgün hayal gücüdür", "Doğada olmayanı var eder", "Croce (Her sanat tekil ifadedir)", "Özgünlük ve yaratıcılık esastır"], palette: "amber" } },
  { authorKey: "teacher_felsefe", areaName: "YKS Felsefe", targetGrade: "10. Sınıf", title: "Din Felsefesi Temel Yaklaşımları: Teizm, Deizm, Panteizm", caption: "Teizm evreni yaratan ve müdahale eden Tanrı'yı savunurken; Deizm yaratıp müdahale etmeyen, Panteizm ise Tanrı ile evreni özdeş gören yaklaşımdır.", visual: { type: "card", badge: "TYT Felsefe • Din Felsefesi", title: "Tanrı Anlayışları Özeti", bullets: ["Teizm: Tanrı evreni yaratmıştır, peygamber ve vahiy gönderir", "Deizm: Tanrı evreni yaratmıştır ancak sonradan müdahale etmez", "Panteizm: Tanrı ve evren birdir, her şey Tanrı'dır (Spinoza)", "Agnostisizm: Tanrı'nın varlığı akılla bilinemez (Bilinmezcilik)"], palette: "indigo" } },
  { authorKey: "teacher_felsefe", areaName: "Felsefe ve Mantık", targetGrade: "12. Sınıf", title: "Kıyas (Tasım) ve Çıkarım Kuralları", caption: "Bütün insanlar ölümlüdür, Sokrates insandır, o halde Sokrates ölümlüdür — iki öncülden zorunlu sonuç çıkaran tümdengelim çıkarımına Kıyas denir!", visual: { type: "solved_example", badge: "12. Sınıf Mantık • Kıyas", title: "Geçerli Bir Kıyas Nasıl Kurulur?", question: "'Bütün metaller iletkendir. Demir bir metaldir.' öncüllerinden çıkan zorunlu sonuç nedir?", steps: ["Büyük terim: iletken | Orta terim: metal | Küçük terim: demir", "Orta terim (metal) sonuç cümlesinde yer almaz", "Küçük terimi büyük terime bağla: Demir iletkendir"], answer: "O halde demir iletkendir.", palette: "violet" } },

  // 15. teacher_pdr
  { authorKey: "teacher_pdr", areaName: "LGS Deneme Koçluğu", targetGrade: "8. Sınıf", title: "Deneme Sonrası Yanlış Defteri Nasıl Tutulur?", caption: "Yanlış yaptığınız soruları sadece doğru şıkkı işaretleyip geçmeyin; kesip deftere yapıştırın ve 1 hafta sonra çözümünü kapatıp tekrar çözün.", visual: { type: "timeline", badge: "PDR • Yanlış Defteri", title: "Net Artıran 4 Adımlı Hata Defteri", steps: [{ stepTitle: "1. Yanlış & Boş Soruyu Kes", desc: "Doğru cevabı üzerine işaretlemeden deftere yapıştır" }, { stepTitle: "2. Hata Sebebini Etiketle", desc: "'Bilgi eksiği / Dikkat / Yanlış okuma' olarak işaretle" }, { stepTitle: "3. Kilit İpucunu Altına Yaz", desc: "Tek cümleyle soruyu çözdüren temel kuralı not et" }, { stepTitle: "4. Pazar Günü Tekrar Çöz", desc: "Aynı hatayı ikinci kez yapmadığından emin ol" }], palette: "indigo" } },
  { authorKey: "teacher_pdr", areaName: "Erteleme & Odak", targetGrade: "Hepsi (Tüm Sınıflar)", title: "Erteleme Alışkanlığını Yenen '2 Dakika Başlangıç Kuralı'", caption: "Bir ödeve başlamak gözünüzde büyüyorsa kendinize sadece 2 dakika söz verin: Kitabı açın ve sadece ilk soruyu okuyun. Başlamak işin %80'idir!", visual: { type: "quote_tip", badge: "PDR • Alışkanlık", bigStat: "2 dk", statLabel: "Başlama eşiğini düşüren mikro adım", quote: "Beyin büyük görevden kaçar ama 2 dakikalık küçük bir adıma direnmez. Sadece masaya oturup ilk 2 dakikayı başlat!", footer: "Deniz Aydın • Sınav Koçu", palette: "teal" } },
  { authorKey: "teacher_pdr", areaName: "Veli: Dijital Güvenlik", targetGrade: "8. Sınıf", title: "Çalışma Masasında Dikkat Dağıtıcıları Sıfırlama", caption: "Telefon çalışma masasındayken (ekranı kapalı bile olsa!) beynin odak kapasitesi %20 düşer. Çalışma bloklarında telefonu başka odaya bırakın.", visual: { type: "card", badge: "PDR • Odak Ortamı", title: "Verimli Çalışma Masası İçin 4 Kural", bullets: ["Telefonu çalışma odasının dışında tut (sessizde bile olsa!)", "Masada sadece o an çalışacağın 1 kitap ve kalem olsun", "Aydınlatma göz hizasının üstünden ve gölgesiz gelsin", "Su şişeni yanında bulundur, mola harici kalkma"], palette: "sky" } },
  { authorKey: "teacher_pdr", areaName: "Sınav Stresi Yönetimi (Lise)", targetGrade: "12. Sınıf", title: "Sınav Haftası Beslenme ve Uyku Düzeni", caption: "Sınava son 1 hafta kala uyku saatinizi her gün 07:00'de uyanacak şekilde sabitleyin ki sınav sabahı beyniniz tam uyanık olsun.", visual: { type: "card", badge: "PDR • Sınav Haftası", title: "Son Hafta Altın Rutin", bullets: ["Uyku ve uyanma saatini gerçek sınav saatine sabitle", "Ağır, yağlı ve alışık olmadığın yiyeceklerden uzak dur", "Son gün yeni konu veya ağır deneme çözme, hafif yürüyüş yap", "Sınav belgelerini bir gün önceden hazırla"], palette: "emerald" } },
  { authorKey: "teacher_pdr", areaName: "Rehber Öğretmen: Aile İletişimi", targetGrade: "Hepsi (Tüm Sınıflar)", title: "Haftalık Aile-Öğrenci Değerlendirme Toplantısı", caption: "Haftada bir Pazar akşamı 15 dakikalık sakin bir sohbetle gelecek haftanın hedeflerini belirlemek evdeki gereksiz tartışmaları bitirir.", visual: { type: "comparison", badge: "PDR • Aile İletişimi", title: "Günlük Baskı vs Haftalık Plan", leftTitle: "GÜNLÜK SORGULAMA", leftItems: ["'Bugün kaç soru çözdün?'", "Sürekli takip gerginlik yaratır", "Öğrenci savunmaya geçer", "İç motivasyonu zedeler"], rightTitle: "HAFTALIK 15 DK SOHBET", rightItems: ["Hafta sonu sakin değerlendirme", "'Gelecek hafta sana nasıl destek olabilirim?'", "Sorumluluk öğrenciye geçer", "Aile bağı güçlenir"], palette: "amber" } },

  // 16. teacher_sinif
  { authorKey: "teacher_sinif", areaName: "4. Sınıf Matematik", targetGrade: "4. Sınıf", title: "Zihinden Çıkarma: Onluklara Tamamlayarak Çöz", caption: "73 - 28 işlemini yaparken 28'i 30'a tamamla (+2), 73 - 30 = 43 bul, sonra 2'yi geri ekle = 45!", visual: { type: "solved_example", badge: "4. Sınıf Matematik • Zihinden", title: "Tamamlayarak Zihinden Çıkarma", question: "73 - 28 işlemini zihinden en hızlı nasıl yaparız?", steps: ["28'i en yakın onluğa (30'a) tamamlamak için 2 ekle", "73'ten 30'u çıkar: 73 - 30 = 43", "Fazladan çıkardığın 2'yi geri ekle: 43 + 2 = 45"], answer: "45", palette: "sky" } },
  { authorKey: "teacher_sinif", areaName: "1-4. Sınıf Türkçe", targetGrade: "3. Sınıf", title: "Eş Anlamlı ve Zıt Anlamlı Sözcükler", caption: "Siyah-Kara eş anlamlıdır (yazılış farklı, anlam aynı); Siyah-Beyaz ise zıt anlamlıdır. Bir kelimenin olumsuzu (gel - gelme) zıt anlamı DEĞİLDİR!", visual: { type: "comparison", badge: "İlkokul Türkçe • Kelime", title: "Eş Anlam vs Zıt Anlam", leftTitle: "EŞ ANLAMLI (Anlamdaş)", leftItems: ["Yazılış farklı, anlam AYNI", "Örn: Siyah = Kara", "Örn: Okul = Mektep", "Örn: Cevap = Yanıt"], rightTitle: "ZIT ANLAMLI (Karşıt)", rightItems: ["Anlamca birbirinin TERSİ", "Örn: Siyah ↔ Beyaz", "Örn: Uzun ↔ Kısa", "Olumsuz eki (-ma/-me) zıt DEĞİLDİR!"], palette: "rose" } },
  { authorKey: "teacher_sinif", areaName: "4. Sınıf Matematik", targetGrade: "4. Sınıf", title: "Paydaları Eşit Kesirlerde Toplama ve Çıkarma", caption: "Paydaları eşit kesirleri toplarken sadece PAYLAR toplanır, payda AYNEN kalır! (2/7 + 3/7 = 5/7).", visual: { type: "quote_tip", badge: "4. Sınıf • Kesirler", bigStat: "2/7 + 3/7", statLabel: "Paylar toplanır, payda değişmez = 5/7", quote: "Kesirleri toplarken paydaları ASLA toplama! 7 eş dilimli pizzanın 2 dilimi ile 3 dilimini toplarsan yine 7'de 5 dilim eder.", footer: "Esra Demirbaş • Sınıf Öğretmeni", palette: "emerald" } },
  { authorKey: "teacher_sinif", areaName: "3. Sınıf Matematik", targetGrade: "3. Sınıf", title: "Zaman Ölçüleri: Gün, Hafta, Ay, Yıl İlişkisi", caption: "1 yıl 365 gün 6 saattir (12 ay / 52 hafta). Şubat ayı normalde 28, 4 yılda bir (artık yıl) 29 gün çeker!", visual: { type: "card", badge: "3. Sınıf Matematik • Zaman", title: "Zaman Ölçü Birimleri Özeti", bullets: ["1 Saat = 60 Dakika   |   1 Dakika = 60 Saniye", "1 Gün = 24 Saat   |   1 Hafta = 7 Gün", "1 Ay = 30 Gün (problemlerde)   |   1 Yıl = 12 Ay = 52 Hafta", "Yumruk kuralı: Tümsek aylar 31 gün, çukurlar 30 (Şubat 28/29)"], palette: "amber" } },
  { authorKey: "teacher_sinif", areaName: "1-4. Sınıf Hayat Bilgisi", targetGrade: "4. Sınıf", title: "Doğal Kaynakları Tasarruflu Kullanma Bilinci", caption: "Diş fırçalarken musluğu kapatmak, kullanılmayan odanın ışığını söndürmek ve kağıtları geri dönüşüme atmak geleceğimizi korur.", visual: { type: "card", badge: "Hayat Bilgisi • Tasarruf", title: "Evde ve Okulda 4 Tasarruf Alışkanlığı", bullets: ["Su: Diş fırçalarken ve el yıkarken musluğu kapalı tut", "Elektrik: Gündüz gün ışığından yararlan, gereksiz lambayı kapat", "Kağıt: Defter ve kağıtların iki yüzünü de kullan, geri dönüştür", "Gıda: Tabağına yiyebileceğin kadar yemek al, israf etme"], palette: "teal" } },

  // 17. teacher_bilisim
  { authorKey: "teacher_bilisim", areaName: "Lise Kodlama", targetGrade: "10. Sınıf", title: "Python Döngülerde break ve continue Farkı", caption: "break döngüyü tamamen sonlandırıp dışarı çıkar; continue ise sadece o adımı atlayıp döngünün bir sonraki turuna geçer!", visual: { type: "comparison", badge: "Python • Döngü Kontrolü", title: "break vs continue", leftTitle: "BREAK (Durdur & Çık)", leftItems: ["Döngüyü anında bitirir", "Sonraki adımlar çalışmaz", "Aranan eleman bulununca ideal", "Döngü dışına atlar"], rightTitle: "CONTINUE (Adımı Atla)", rightItems: ["Sadece mevcut turu atlar", "Döngü sonraki değerle sürer", "İstenmeyen veriyi pas geçer", "Döngü devam eder"], palette: "sky" } },
  { authorKey: "teacher_bilisim", areaName: "Lise Kodlama", targetGrade: "10. Sınıf", title: "Python Liste Metotları: append, pop, sort ve Slicing", caption: "list[0] ilk elemanı, list[-1] son elemanı, list[1:4] ise 1, 2 ve 3. indeksteki elemanları verir!", visual: { type: "formula", badge: "Python • Listeler", title: "En Çok Kullanılan Liste İşlemleri", formulas: [{ label: "Sona Eleman Ekleme", expr: "sayilar.append(42)" }, { label: "Sondan Silme & Alma", expr: "son = sayilar.pop()" }, { label: "Sıralama (Küçük → Büyük)", expr: "sayilar.sort()" }, { label: "Dilimleme (Slicing)", expr: "alt_liste = sayilar[1:4]  # 1, 2, 3" }], note: "Python'da indeks numaraları her zaman 0'dan başlar!", palette: "slate" } },
  { authorKey: "teacher_bilisim", areaName: "Kodlama ve Algoritma", targetGrade: "11. Sınıf", title: "Algoritma Hızı: Doğrusal Arama vs İkili Arama (Big-O)", caption: "1 milyon kayıtlık sıralı bir listede Doğrusal Arama en fazla 1 milyon adım atarken, İkili Arama (Binary Search) en fazla 20 adımda sonuca ulaşır!", visual: { type: "quote_tip", badge: "Algoritma • Big-O", bigStat: "20 Adım", statLabel: "1 Milyon veride Binary Search hızı", quote: "Sıralı bir listede ortadan bölerek arama yapan İkili Arama (O(log n)), 1 milyon veride hedefi en fazla 20 adımda bulur!", footer: "Emre Yaman • Bilişim", palette: "indigo" } },
  { authorKey: "teacher_bilisim", areaName: "Dijital Vatandaşlık", targetGrade: "8. Sınıf", title: "Bulut Bilişim ve 3-2-1 Yedekleme Kuralı", caption: "Önemli projelerinizi tek bir USB bellekte bırakmayın! 3 kopya, 2 farklı ortam ve 1 uzak (bulut) yedekleme ile veri kaybını sıfırlayın.", visual: { type: "card", badge: "Bilişim • Veri Güvenliği", title: "3-2-1 Yedekleme Stratejisi", bullets: ["3 Kopya: Asıl dosya + 2 adet yedek kopya tut", "2 Farklı Ortam: Örneğin bilgisayar diski + harici SSD", "1 Bulut Yedeği: Şifreli bulut depolamada güvenli kopya", "Otomatik senkronizasyon ile son dakika sürprizlerini önle"], palette: "emerald" } },
  { authorKey: "teacher_bilisim", areaName: "Yapay Zeka", targetGrade: "11. Sınıf", title: "Yapay Zekaya Etkili Soru Sorma (Prompt Mühendisliği)", caption: "Yapay zekadan kaliteli yanıt almak için: Rol + Görev + Seviye + Format belirtin! ('Sen bir fizik öğretmenisin, 10. sınıf seviyesinde 3 örnek ver.')", visual: { type: "timeline", badge: "Yapay Zeka • Prompting", title: "Etkili Prompt Yazmanın 4 Bileşeni", steps: [{ stepTitle: "1. Rol Tanımla", desc: "'Sen deneyimli bir 8. sınıf matematik öğretmenisin' gibi bağlam ver" }, { stepTitle: "2. Net Görev Yaz", desc: "'EBOB-EKOK farkını günlük hayattan bir örnekle açıkla'" }, { stepTitle: "3. Kısıt & Seviye Belirt", desc: "'Yeni nesil LGS seviyesinde, en fazla 4 madde halinde'" }, { stepTitle: "4. Kontrol Sorusu İste", desc: "'Sonunda kendimi test edebileceğim 2 mini soru ekle'" }], palette: "violet" } },

  // 18. teacher_kpss
  { authorKey: "teacher_kpss", areaName: "KPSS Genel Yetenek", targetGrade: "Hepsi (Tüm Sınıflar)", title: "Karışım Problemlerinde Yüzde Denge Formülü", caption: "(A miktarı × A yüzdesi) + (B miktarı × B yüzdesi) = (Toplam Miktar × Son Yüzde) formülü tüm tuz-su ve alkol-su sorularını çözer!", visual: { type: "solved_example", badge: "KPSS Matematik • Karışım", title: "Tuz-Su Karışımı Oran Hesabı", question: "%20'si tuz olan 60 g tuzlu suya 40 g saf su eklenirse yeni karışımın tuz oranı % kaç olur?", steps: ["Saf suyun tuz oranı %0'dır! Formülü kur:", "(60 × 20) + (40 × 0) = (60 + 40) × x", "1200 = 100 · x → x = 12"], answer: "Yeni tuz oranı = %12", palette: "teal" } },
  { authorKey: "teacher_kpss", areaName: "DGS Matematik", targetGrade: "Hepsi (Tüm Sınıflar)", title: "Hareket Problemleri: Tren ve Tünel Geçişi", caption: "Bir trenin kendi uzunluğu L_tren, tünelin uzunluğu L_tünel ise trenin tüneli tamamen geçmesi için alacağı toplam yol (L_tren + L_tünel)'dir!", visual: { type: "formula", badge: "KPSS-DGS • Hareket", title: "Tren-Tünel & Karşılıklı Hareket", formulas: [{ label: "Temel Yol Formülü", expr: "Yol (x) = Hız (V) × Zaman (t)" }, { label: "Zıt Yönde (Karşılaşma)", expr: "x = (V₁ + V₂) · t" }, { label: "Aynı Yönde (Yetişme)", expr: "x = (V₁ - V₂) · t   (V₁ > V₂)" }, { label: "Trenin Tüneli Geçmesi", expr: "L_tren + L_tünel = V_tren · t" }], note: "Birim uyumuna dikkat: km/sa → m/sn çevirmek için 5/18 ile çarp!", palette: "indigo" } },
  { authorKey: "teacher_kpss", areaName: "KPSS Genel Kültür", targetGrade: "Hepsi (Tüm Sınıflar)", title: "KPSS Coğrafya: Türkiye'nin Dağları (Kıvrım, Kırık, Volkanik)", caption: "Ege'deki Kaz, Madra, Yunt, Bozdağlar, Aydın ve Menteşe kırık dağlardır ('KaZMa Yutmuş Boz Ayı Meledi' + Nur/Amanos!).", visual: { type: "card", badge: "KPSS Coğrafya • Yer Şekilleri", title: "Türkiye'de 3 Dağ Oluşum Türü", bullets: ["Kırık Dağlar (Horst): Kaz, Madra, Yunt, Boz, Aydın, Menteşe, Nur", "Volkanik Dağlar: Ağrı, Tendürek, Süphan, Nemrut, Erciyes, Hasan", "Kıvrım Dağlar: Kuzey Anadolu Dağları (Kaçkar) ve Toroslar", "Buzul şekilleri Türkiye'de sadece 2000m üstü yüksek dağlardadır"], palette: "amber" } },
  { authorKey: "teacher_kpss", areaName: "KPSS Genel Kültür", targetGrade: "Hepsi (Tüm Sınıflar)", title: "İlk Türk-İslam Devletleri: Karahanlılar, Gazneliler, Büyük Selçuklu", caption: "Karahanlılar Türkçeyi resmi dil ilan eden ilk Türk-İslam devleti, Büyük Selçuklu ise Nizamiye Medreseleri ile yükseköğretimi başlatan devlettir.", visual: { type: "card", badge: "KPSS Tarih • Türk-İslam", title: "İlk Türk-İslam Devletleri İlkleri", bullets: ["Karahanlılar: Orta Asya'da ilk Müslüman Türk devleti, Türkçe resmi dil", "Gazneliler: 'Sultan' unvanını kullanan ilk Türk hükümdar (Gazneli Mahmut)", "Büyük Selçuklu: 1071 Malazgirt ile Anadolu'nun kapısı açıldı", "Nizamiye Medreseleri: Nizamülmülk tarafından kurulan ilk üniversite örneği"], palette: "rose" } },
  { authorKey: "teacher_kpss", areaName: "ALES Sayısal", targetGrade: "Hepsi (Tüm Sınıflar)", title: "Sayısal Mantık: Şifreleme ve Sembol Soruları", caption: "Harf-sayı şifreleme sorularında tekrar eden harflerin konumunu (örneğin 2. ve 5. sıradaki aynı harf) eşitleyerek şıkları 10 saniyede eleyebilirsiniz!", visual: { type: "quote_tip", badge: "KPSS-ALES • Sayısal Mantık", bigStat: "EŞLE", statLabel: "Tekrar eden harf = tekrar eden rakam", quote: "Şifreleme sorularında tüm kelimenin şifresini çözmeye çalışma; aynı konumda tekrar eden iki harfi yakala, şıkların yarısı elenir!", footer: "Sinan Acar • KPSS & ALES", palette: "slate" } },

  // 19. teacher_muzik
  { authorKey: "teacher_muzik", areaName: "5-8. Sınıf Müzik", targetGrade: "7. Sınıf", title: "Aksak Ölçüler: Türk Halk Müziğinde 7/8 ve 9/8", caption: "Batı müziğindeki 2/4, 3/4, 4/4 basit ölçülerin yanında Türk halk müziği 5/8, 7/8 ve 9/8 gibi aksak (bileşik) ritimlerle çok zengindir!", visual: { type: "card", badge: "Müzik • Ritim & Ölçü", title: "Türk Müziğinde Aksak Ölçü Örnekleri", bullets: ["5/8 (2+3 veya 3+2): Karadeniz ve Doğu Anadolu ezgileri", "7/8 (2+2+3 veya 3+2+2): Karadeniz horon ritimleri", "9/8 (2+2+2+3): Ege zeybekleri ve Trakya oyun havaları", "Aksak ölçüde güçlü ve zayıf vuruşlar asimetrik dağılır"], palette: "amber" } },
  { authorKey: "teacher_muzik", areaName: "Sanat ve Müzik", targetGrade: "8. Sınıf", title: "Türk Halk Müziği Çalgıları: Bağlama, Kemane ve Mey", caption: "Tezeneli telli çalgımız Bağlama (Saz) üçlü grup tellere sahiptir; kısa sap ve uzun sap akort düzenleriyle Anadolu'nun sesini taşır.", visual: { type: "card", badge: "Müzik • Halk Çalgıları", title: "Anadolu'nun 4 Geleneksel Çalgısı", bullets: ["Bağlama (Tezeneli Telli): Kısa sap (bozuk/bağlama düzeni) & uzun sap", "Kabak Kemane & Kemençe (Yaylı): Ege ve Karadeniz'in karakteristik sesi", "Ney, Kaval & Mey (Üflemeli): Nefes ve üfleme tekniğiyle derin tını", "Bendir & Darbuka (Vurmalı): Ritim ve usul eşliği"], palette: "teal" } },
  { authorKey: "teacher_muzik", areaName: "Sanat ve Müzik", targetGrade: "7. Sınıf", title: "Çokseslilik ve Koro Kültürü (SATB)", caption: "Klasik korolarda sesler inceden kalına Soprano (ince kadın), Alto (kalın kadın), Tenor (ince erkek) ve Bas (kalın erkek) olarak 4 partiye ayrılır.", visual: { type: "timeline", badge: "Müzik • Koro & Sesler", title: "Koroda 4 Ana Ses Grubu (SATB)", steps: [{ stepTitle: "Soprano (En Tiz Kadın Sesi)", desc: "Genellikle eserin ana melodisini taşır" }, { stepTitle: "Alto (Pes Kadın Sesi)", desc: "Sıcak ve dolgun orta armoniyi oluşturur" }, { stepTitle: "Tenor (Tiz Erkek Sesi)", desc: "Parlak tınıyla melodiyi destekler" }, { stepTitle: "Bas (En Kalın Erkek Sesi)", desc: "Akorların temelini ve derinliğini kurar" }], palette: "indigo" } },
  { authorKey: "teacher_muzik", areaName: "Sanat ve Müzik", targetGrade: "8. Sınıf", title: "Klasik Batı Müziği Dönemleri: Barok, Klasik, Romantik", caption: "Barok dönemde J.S. Bach, Klasik dönemde Mozart & Beethoven, Romantik dönemde ise Chopin & Çaykovski öne çıkar.", visual: { type: "comparison", badge: "Müzik Tarihi • Dönemler", title: "Barok vs Romantik Dönem", leftTitle: "BAROK DÖNEM (1600-1750)", leftItems: ["Klavsen ve org öne çıkar", "Polifonik (çok sesli) kontrpuan", "Süslü ve düzenli ritmik yapı", "J. S. Bach, Vivaldi, Handel"], rightTitle: "ROMANTİK DÖNEM (1820-1900)", rightItems: ["Piyano ve büyük senfoni orkestrası", "Bireysel duygu, tutku ve ulusalcılık", "Serbest form ve dinamik zıtlıklar", "Chopin, Liszt, Çaykovski"], palette: "violet" } },
  { authorKey: "teacher_muzik", areaName: "5-8. Sınıf Müzik", targetGrade: "5. Sınıf", title: "Solfej ve İşitme Pratiği: Bona ile Ritim Okuma", caption: "Notaları seslendirmeden önce sadece isimleriyle ve doğru süre değerleriyle (ta-ti-ti) ritmik okumaya BONA denir!", visual: { type: "quote_tip", badge: "Müzik Eğitimi • Solfej", bigStat: "BONA", statLabel: "Melodisiz, ritmik nota okuma çalışması", quote: "Yeni bir parçayı çalmadan önce 2 dakika BONA (sadece ritmik nota okuma) yaparsan, enstrümanda hata oranını yarı yarıya düşürürsün.", footer: "Dilara Şan • Müzik Öğretmeni", palette: "rose" } },

  // 20. teacher_ozelegitim
  { authorKey: "teacher_ozelegitim", areaName: "Özel Eğitim Desteği", targetGrade: "1. Sınıf", title: "İşitsel Dikkat ve Yönerge Takibi Oyunları", caption: "Tek basamaklı yönergelerden ('Topu al') başlayıp iki ve üç basamaklı yönergelere ('Kalemi al, defteri aç ve sayfa 5'i bul') kademeli geçin.", visual: { type: "timeline", badge: "Özel Eğitim • İşitsel Dikkat", title: "Kademeli Yönerge Takip Basamakları", steps: [{ stepTitle: "1. Göz Teması Kur", desc: "Yönerge vermeden önce çocuğun dikkatini sakinçe kazan" }, { stepTitle: "2. Kısa ve Net Cümle", desc: "Tek seferde anlaşılır, olumlu ifadeler kullan" }, { stepTitle: "3. Görsel İpucu ile Destekle", desc: "Gerekirse eliyle veya kartla adımı göster" }, { stepTitle: "4. Başarıyı Anında Kutla", desc: "Adımı tamamladığında somut şekilde takdir et" }], palette: "teal" } },
  { authorKey: "teacher_ozelegitim", areaName: "Özel Eğitim Desteği", targetGrade: "2. Sınıf", title: "Örüntü Tamamlama ile Matematiksel Düşünme", caption: "Kırmızı-Mavi-Sarı-Kırmızı-Mavi-? gibi renk ve şekil örüntüleri, çocukların kural keşfetme ve tahmin yürütme becerisini geliştirir.", visual: { type: "solved_example", badge: "Özel Eğitim • Örüntü", title: "Görsel Örüntü Kuralını Bulma", question: "★ ● ▲ ★ ● ▲ ★ ● ? örüntüsünde soru işareti yerine ne gelmelidir?", steps: ["Tekrar eden bloğu bul: (★ ● ▲) — 3'lü grup!", "Her grupta 1. Yıldız, 2. Daire, 3. Üçgen var", "Son grupta ★ ve ● var; sıradaki 3. şekil ▲ olur"], answer: "▲ (Üçgen)", palette: "amber" } },
  { authorKey: "teacher_ozelegitim", areaName: "Erken Çocukluk Gelişimi", targetGrade: "1. Sınıf", title: "Duyusal Mola (Brain Break) ile Odak Yenileme", caption: "15 dakikalık masa başı çalışmadan sonra 2 dakikalık esneme, derin nefes veya denge oyunu çocuğun dikkat süresini yeniden şarj eder.", visual: { type: "card", badge: "Özel Eğitim • Odak Molası", title: "2 Dakikalık 4 Duyusal Mola", bullets: ["10 saniye kolları yukarı uzatıp yıldız gibi esneme", "Balon şişirme nefesi (derin nefes alıp yavaşça üfleme)", "Tek ayak üzerinde 10 saniye denge oyunu", "İki avucu birbirine bastırıp gevşetme"], palette: "sky" } },
  { authorKey: "teacher_ozelegitim", areaName: "Özel Eğitim Desteği", targetGrade: "3. Sınıf", title: "Sosyal Öyküler ile İletişim ve Empati Becerisi", caption: "Sıra bekleme, paylaşma veya yeni bir ortama girme gibi durumları kısa resimli hikayelerle önceden canlandırmak çocuğun uyumunu kolaylaştırır.", visual: { type: "card", badge: "Özel Eğitim • Sosyal Beceri", title: "Sosyal Öykü Yazmanın 4 Kuralı", bullets: ["Çocuğun bakış açısından ('Ben...') sade cümlelerle yaz", "Durumun nedenini ve ne beklendiğini net açıkla", "Yasaklayıcı dil yerine 'Şunu yapabilirim' cümleleri kullan", "Olay yaşanmadan önce sakin bir anda birlikte oku"], palette: "violet" } },
  { authorKey: "teacher_ozelegitim", areaName: "Özel Eğitim Desteği", targetGrade: "4. Sınıf", title: "Ev-Okul İş Birliği: Ortak İlerleme Takibi", caption: "Öğretmen ve velinin aynı destek dilini ve aynı görsel ipuçlarını kullanması çocuğun öğrendiği beceriyi kalıcı hale getirir.", visual: { type: "quote_tip", badge: "Özel Eğitim • İş Birliği", bigStat: "EKİP", statLabel: "Öğretmen + Veli aynı yönde ilerler", quote: "Okulda kazandırılan her küçük beceri evde aynı sabır ve olumlu pekiştirme ile desteklendiğinde kalıcı başarıya dönüşür.", footer: "Nihal Kaya • Özel Eğitim", palette: "emerald" } },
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

async function renderVisualForPost(post, authorName) {
  const v = post.visual;
  if (v.type === "formula") return renderFormulaWebp({ ...v, footer: authorName });
  if (v.type === "comparison") return renderComparisonWebp({ ...v, footer: authorName });
  if (v.type === "timeline") return renderTimelineWebp({ ...v, footer: authorName });
  if (v.type === "quote_tip") return renderQuoteTipWebp({ ...v, footer: v.footer ?? authorName });
  if (v.type === "solved_example") return renderSolvedExampleWebp({ ...v, footer: authorName });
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

  console.log(`Connected to ${supabaseUrl}. Preparing ${TEACHER_POSTS_V2.length} additional teacher posts & visuals...`);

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

  for (let i = 0; i < TEACHER_POSTS_V2.length; i++) {
    const post = TEACHER_POSTS_V2[i];
    const teacher = teacherByKey.get(post.authorKey);
    if (!teacher) continue;

    const webpBuf = await renderVisualForPost(post, teacher.full_name);
    const storagePath = `community/teacher-pack-2/${String(i + 1).padStart(3, "0")}-${slugifyPath(post.title)}.webp`;
    const mediaUrl = await uploadWebp(sb, "social-media", storagePath, webpBuf);

    const { data: existing } = await sb
      .from("social_posts")
      .select("id")
      .eq("author_id", teacher.id)
      .eq("title", post.title)
      .maybeSingle();

    if (existing) {
      await sb.from("social_posts").update({ media_url: mediaUrl, media_type: "image", is_reel: false }).eq("id", existing.id);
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
      created_at: minutesAgo(2 + i * 7),
    });

    if (insErr) {
      console.error(`Failed inserting "${post.title}":`, insErr.message);
      continue;
    }
    created++;

    if ((i + 1) % 20 === 0) {
      console.log(`Progress: ${i + 1}/${TEACHER_POSTS_V2.length} visuals uploaded & posts processed...`);
    }
  }

  console.log(`DONE! Created: ${created}, Updated: ${updated} (Total: ${created + updated}/${TEACHER_POSTS_V2.length}).`);
}

main().catch((err) => {
  console.error("Seed v2 error:", err);
  process.exit(1);
});
