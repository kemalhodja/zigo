import fs from "node:fs";
import path from "node:path";
import pg from "pg";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";

const { Client } = pg;

function loadEnv() {
  for (const file of [".env.local", ".env.vercel.production"]) {
    const fullPath = path.join(process.cwd(), file);
    if (!fs.existsSync(fullPath)) continue;
    for (const line of fs.readFileSync(fullPath, "utf8").split(/\r?\n/)) {
      const m = line.match(/^([^=#\s]+)=(.*)$/);
      if (m && !process.env[m[1]]) {
        process.env[m[1]] = m[2].trim().replace(/^['"]|['"]$/g, "");
      }
    }
  }
}

function makeFieldSvg({ bg1, bg2, glow, accent1, accent2, icon }) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${bg1}"/>
      <stop offset="100%" stop-color="${bg2}"/>
    </linearGradient>
    <radialGradient id="halo" cx="50%" cy="42%" r="48%">
      <stop offset="0%" stop-color="${glow}" stop-opacity="0.55"/>
      <stop offset="65%" stop-color="${glow}" stop-opacity="0.12"/>
      <stop offset="100%" stop-color="${glow}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="glass" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.06"/>
    </linearGradient>
    <linearGradient id="accent" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${accent1}"/>
      <stop offset="100%" stop-color="${accent2}"/>
    </linearGradient>
    <linearGradient id="rim" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.45"/>
      <stop offset="50%" stop-color="#FFFFFF" stop-opacity="0.12"/>
      <stop offset="100%" stop-color="${accent1}" stop-opacity="0.35"/>
    </linearGradient>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="14" stdDeviation="16" flood-color="#050814" flood-opacity="0.42"/>
    </filter>
    <filter id="softGlow" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="8" result="blur"/>
      <feMerge>
        <feMergeNode in="blur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
  </defs>

  <rect width="512" height="512" fill="url(#bg)"/>
  <circle cx="256" cy="220" r="230" fill="url(#halo)"/>
  <circle cx="256" cy="256" r="196" fill="none" stroke="#FFFFFF" stroke-opacity="0.07" stroke-width="2"/>
  <circle cx="256" cy="256" r="154" fill="url(#glass)" stroke="url(#rim)" stroke-width="2.5" filter="url(#shadow)"/>
  <ellipse cx="256" cy="148" rx="92" ry="30" fill="#FFFFFF" fill-opacity="0.08"/>

  <!-- Subtle corner bokeh dots -->
  <circle cx="96" cy="108" r="10" fill="${accent1}" fill-opacity="0.22"/>
  <circle cx="418" cy="118" r="7" fill="#FFFFFF" fill-opacity="0.22"/>
  <circle cx="408" cy="396" r="12" fill="${accent2}" fill-opacity="0.20"/>
  <circle cx="104" cy="388" r="6" fill="#FFFFFF" fill-opacity="0.18"/>

  <g filter="url(#shadow)">
    ${icon}
  </g>
</svg>`;
}

const FIELDS = {
  matematik: {
    bg1: "#1E1B4B",
    bg2: "#312E81",
    glow: "#818CF8",
    accent1: "#FDE68A",
    accent2: "#F59E0B",
    icon: `
      <rect x="178" y="178" width="156" height="156" rx="28" fill="none" stroke="url(#accent)" stroke-width="14"/>
      <line x1="256" y1="178" x2="256" y2="334" stroke="#FFFFFF" stroke-opacity="0.88" stroke-width="10"/>
      <line x1="178" y1="256" x2="334" y2="256" stroke="#FFFFFF" stroke-opacity="0.88" stroke-width="10"/>
      <line x1="202" y1="217" x2="234" y2="217" stroke="url(#accent)" stroke-width="10" stroke-linecap="round"/>
      <line x1="218" y1="201" x2="218" y2="233" stroke="url(#accent)" stroke-width="10" stroke-linecap="round"/>
      <line x1="278" y1="217" x2="310" y2="217" stroke="#FFFFFF" stroke-width="10" stroke-linecap="round"/>
      <line x1="206" y1="283" x2="230" y2="307" stroke="#FFFFFF" stroke-width="9" stroke-linecap="round"/>
      <line x1="230" y1="283" x2="206" y2="307" stroke="#FFFFFF" stroke-width="9" stroke-linecap="round"/>
      <line x1="278" y1="288" x2="310" y2="288" stroke="url(#accent)" stroke-width="9" stroke-linecap="round"/>
      <line x1="278" y1="304" x2="310" y2="304" stroke="url(#accent)" stroke-width="9" stroke-linecap="round"/>
    `,
  },
  geometri: {
    bg1: "#083344",
    bg2: "#0E7490",
    glow: "#22D3EE",
    accent1: "#A5F3FC",
    accent2: "#38BDF8",
    icon: `
      <polygon points="256,158 352,326 160,326" fill="url(#accent)" fill-opacity="0.22" stroke="url(#accent)" stroke-width="14" stroke-linejoin="round"/>
      <polygon points="256,158 352,326 256,282" fill="#FFFFFF" fill-opacity="0.16"/>
      <line x1="256" y1="158" x2="256" y2="326" stroke="#FFFFFF" stroke-opacity="0.82" stroke-width="7" stroke-dasharray="10 10"/>
      <circle cx="256" cy="158" r="14" fill="#FFFFFF"/>
      <circle cx="160" cy="326" r="14" fill="url(#accent)"/>
      <circle cx="352" cy="326" r="14" fill="url(#accent)"/>
      <path d="M256,294 L286,294 L286,326" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linejoin="round"/>
    `,
  },
  fizik: {
    bg1: "#0F172A",
    bg2: "#1D4ED8",
    glow: "#60A5FA",
    accent1: "#FCD34D",
    accent2: "#38BDF8",
    icon: `
      <g fill="none" stroke-width="11" stroke-linecap="round">
        <ellipse cx="256" cy="256" rx="108" ry="44" stroke="#93C5FD" transform="rotate(0 256 256)"/>
        <ellipse cx="256" cy="256" rx="108" ry="44" stroke="#E0F2FE" transform="rotate(60 256 256)"/>
        <ellipse cx="256" cy="256" rx="108" ry="44" stroke="url(#accent)" transform="rotate(120 256 256)"/>
      </g>
      <circle cx="256" cy="256" r="24" fill="url(#accent)" filter="url(#softGlow)"/>
      <circle cx="364" cy="256" r="11" fill="#FFFFFF"/>
      <circle cx="202" cy="162" r="10" fill="#FDE68A"/>
      <circle cx="202" cy="350" r="10" fill="#7DD3FC"/>
    `,
  },
  kimya: {
    bg1: "#022C22",
    bg2: "#047857",
    glow: "#34D399",
    accent1: "#6EE7B7",
    accent2: "#2DD4BF",
    icon: `
      <path d="M224,162 L288,162 M234,162 L234,228 L178,324 C170,338 180,356 196,356 L316,356 C332,356 342,338 334,324 L278,228 L278,162"
            fill="#FFFFFF" fill-opacity="0.12" stroke="#FFFFFF" stroke-width="12" stroke-linejoin="round" stroke-linecap="round"/>
      <path d="M204,292 L308,292 L330,328 C334,336 328,348 316,348 L196,348 C184,348 178,336 182,328 Z"
            fill="url(#accent)"/>
      <circle cx="232" cy="316" r="9" fill="#FFFFFF" fill-opacity="0.8"/>
      <circle cx="272" cy="326" r="11" fill="#FFFFFF" fill-opacity="0.65"/>
      <circle cx="256" cy="258" r="9" fill="#6EE7B7" fill-opacity="0.85"/>
      <circle cx="242" cy="198" r="7" fill="#A7F3D0" fill-opacity="0.75"/>
      <circle cx="274" cy="138" r="8" fill="#6EE7B7" fill-opacity="0.85"/>
    `,
  },
  biyoloji: {
    bg1: "#064E3B",
    bg2: "#15803D",
    glow: "#4ADE80",
    accent1: "#BEF264",
    accent2: "#22C55E",
    icon: `
      <path d="M196,162 C296,192 216,320 316,350" fill="none" stroke="#FFFFFF" stroke-width="13" stroke-linecap="round"/>
      <path d="M316,162 C216,192 296,320 196,350" fill="none" stroke="url(#accent)" stroke-width="13" stroke-linecap="round"/>
      <line x1="216" y1="186" x2="296" y2="186" stroke="#FFFFFF" stroke-opacity="0.8" stroke-width="9" stroke-linecap="round"/>
      <line x1="234" y1="220" x2="278" y2="220" stroke="#BEF264" stroke-width="9" stroke-linecap="round"/>
      <line x1="234" y1="292" x2="278" y2="292" stroke="#BEF264" stroke-width="9" stroke-linecap="round"/>
      <line x1="216" y1="326" x2="296" y2="326" stroke="#FFFFFF" stroke-opacity="0.8" stroke-width="9" stroke-linecap="round"/>
      <circle cx="256" cy="256" r="16" fill="#FFFFFF"/>
    `,
  },
  fen: {
    bg1: "#0C4A6E",
    bg2: "#3730A3",
    glow: "#38BDF8",
    accent1: "#7DD3FC",
    accent2: "#A5B4FC",
    icon: `
      <circle cx="248" cy="264" r="68" fill="url(#accent)" fill-opacity="0.92"/>
      <ellipse cx="248" cy="264" rx="122" ry="34" fill="none" stroke="#FFFFFF" stroke-width="12" transform="rotate(-22 248 264)"/>
      <circle cx="348" cy="182" r="18" fill="#FDE68A" filter="url(#softGlow)"/>
      <circle cx="172" cy="176" r="8" fill="#FFFFFF" fill-opacity="0.9"/>
      <circle cx="366" cy="316" r="9" fill="#BAE6FD" fill-opacity="0.9"/>
      <path d="M222,250 C236,232 262,226 282,238" fill="none" stroke="#FFFFFF" stroke-opacity="0.55" stroke-width="8" stroke-linecap="round"/>
    `,
  },
  turkce: {
    bg1: "#4C0519",
    bg2: "#9F1239",
    glow: "#FB7185",
    accent1: "#FDE68A",
    accent2: "#FDA4AF",
    icon: `
      <path d="M168,200 C208,186 240,196 256,216 C272,196 304,186 344,200 L344,328 C304,314 272,324 256,344 C240,324 208,314 168,328 Z"
            fill="#FFFFFF" fill-opacity="0.92" stroke="#FFFFFF" stroke-width="10" stroke-linejoin="round"/>
      <line x1="256" y1="216" x2="256" y2="344" stroke="#9F1239" stroke-width="8"/>
      <line x1="194" y1="234" x2="236" y2="244" stroke="#BE123C" stroke-opacity="0.55" stroke-width="7" stroke-linecap="round"/>
      <line x1="194" y1="264" x2="236" y2="274" stroke="#BE123C" stroke-opacity="0.55" stroke-width="7" stroke-linecap="round"/>
      <line x1="276" y1="244" x2="318" y2="234" stroke="#BE123C" stroke-opacity="0.55" stroke-width="7" stroke-linecap="round"/>
      <line x1="276" y1="274" x2="318" y2="264" stroke="#BE123C" stroke-opacity="0.55" stroke-width="7" stroke-linecap="round"/>
      <path d="M292,154 L338,200 L278,244 L264,258 L272,226 Z" fill="url(#accent)" stroke="#78350F" stroke-opacity="0.35" stroke-width="4" stroke-linejoin="round"/>
    `,
  },
  tarih: {
    bg1: "#451A03",
    bg2: "#92400E",
    glow: "#FBBF24",
    accent1: "#FDE68A",
    accent2: "#D97706",
    icon: `
      <rect x="190" y="160" width="132" height="18" rx="9" fill="url(#accent)"/>
      <rect x="190" y="334" width="132" height="18" rx="9" fill="url(#accent)"/>
      <path d="M206,178 C206,232 256,246 256,256 C256,266 206,280 206,334 L306,334 C306,280 256,266 256,256 C256,246 306,232 306,178 Z"
            fill="#FFFFFF" fill-opacity="0.16" stroke="#FFFFFF" stroke-width="10" stroke-linejoin="round"/>
      <polygon points="224,202 288,202 256,244" fill="url(#accent)" fill-opacity="0.9"/>
      <polygon points="220,328 292,328 256,286" fill="url(#accent)" fill-opacity="0.95"/>
      <circle cx="256" cy="264" r="5" fill="#FDE68A"/>
    `,
  },
  cografya: {
    bg1: "#0B3B66",
    bg2: "#0369A1",
    glow: "#38BDF8",
    accent1: "#86EFAC",
    accent2: "#22D3EE",
    icon: `
      <circle cx="256" cy="252" r="88" fill="#0EA5E9" stroke="#FFFFFF" stroke-width="10"/>
      <path d="M210,196 C236,184 268,194 282,216 C294,234 268,248 254,242 C240,236 226,256 238,274 C250,292 224,312 204,296 C188,284 190,214 210,196 Z"
            fill="#4ADE80"/>
      <path d="M294,244 C314,236 336,252 332,276 C328,298 302,312 286,302 C272,292 276,252 294,244 Z"
            fill="#86EFAC"/>
      <path d="M180,324 A106,106 0 0,0 332,180" fill="none" stroke="#FDE68A" stroke-width="10" stroke-linecap="round"/>
      <line x1="256" y1="340" x2="256" y2="372" stroke="#FDE68A" stroke-width="12" stroke-linecap="round"/>
      <line x1="214" y1="372" x2="298" y2="372" stroke="#FDE68A" stroke-width="12" stroke-linecap="round"/>
    `,
  },
  ingilizce: {
    bg1: "#2E1065",
    bg2: "#6D28D9",
    glow: "#C084FC",
    accent1: "#F5D0FE",
    accent2: "#60A5FA",
    icon: `
      <path d="M174,196 C174,174 192,158 214,158 L314,158 C336,158 354,174 354,196 L354,274 C354,296 336,312 314,312 L248,312 L198,352 L204,312 L214,312 C192,312 174,296 174,274 Z"
            fill="#FFFFFF" fill-opacity="0.92"/>
      <circle cx="222" cy="236" r="14" fill="#7C3AED"/>
      <circle cx="264" cy="236" r="14" fill="#A855F7"/>
      <circle cx="306" cy="236" r="14" fill="#3B82F6"/>
      <path d="M150,248 A114,114 0 0,1 186,154" fill="none" stroke="url(#accent)" stroke-width="10" stroke-linecap="round"/>
    `,
  },
  bilisim: {
    bg1: "#090D1F",
    bg2: "#0E7490",
    glow: "#22D3EE",
    accent1: "#67E8F9",
    accent2: "#818CF8",
    icon: `
      <rect x="200" y="200" width="112" height="112" rx="22" fill="#FFFFFF" fill-opacity="0.14" stroke="url(#accent)" stroke-width="12"/>
      <rect x="228" y="228" width="56" height="56" rx="12" fill="url(#accent)"/>
      <g stroke="#FFFFFF" stroke-width="10" stroke-linecap="round">
        <line x1="226" y1="168" x2="226" y2="198"/>
        <line x1="256" y1="168" x2="256" y2="198"/>
        <line x1="286" y1="168" x2="286" y2="198"/>
        <line x1="226" y1="314" x2="226" y2="344"/>
        <line x1="256" y1="314" x2="256" y2="344"/>
        <line x1="286" y1="314" x2="286" y2="344"/>
        <line x1="168" y1="226" x2="198" y2="226"/>
        <line x1="168" y1="256" x2="198" y2="256"/>
        <line x1="168" y1="286" x2="198" y2="286"/>
        <line x1="314" y1="226" x2="344" y2="226"/>
        <line x1="314" y1="256" x2="344" y2="256"/>
        <line x1="314" y1="286" x2="344" y2="286"/>
      </g>
    `,
  },
  felsefe: {
    bg1: "#3B0764",
    bg2: "#86198F",
    glow: "#F0ABFC",
    accent1: "#FDE68A",
    accent2: "#F5D0FE",
    icon: `
      <path d="M256,162 C214,162 184,194 184,234 C184,264 202,286 220,300 L224,320 L288,320 L292,300 C310,286 328,264 328,234 C328,194 298,162 256,162 Z"
            fill="url(#accent)" fill-opacity="0.92" filter="url(#softGlow)"/>
      <rect x="224" y="330" width="64" height="14" rx="7" fill="#FFFFFF"/>
      <rect x="234" y="352" width="44" height="12" rx="6" fill="#FFFFFF" fill-opacity="0.85"/>
      <path d="M236,246 C236,228 248,218 256,218 C264,218 276,228 276,246" fill="none" stroke="#FFFFFF" stroke-width="9" stroke-linecap="round"/>
      <line x1="256" y1="246" x2="256" y2="294" stroke="#FFFFFF" stroke-width="8" stroke-linecap="round"/>
    `,
  },
  sinif: {
    bg1: "#075985",
    bg2: "#0284C7",
    glow: "#FDE68A",
    accent1: "#FDE047",
    accent2: "#FB923C",
    icon: `
      <polygon points="256,158 283,220 350,226 299,270 314,336 256,301 198,336 213,270 162,226 229,220"
               fill="url(#accent)" stroke="#FFFFFF" stroke-width="10" stroke-linejoin="round"/>
      <circle cx="256" cy="252" r="22" fill="#FFFFFF" fill-opacity="0.35"/>
    `,
  },
  ogrenci: {
    bg1: "#1D4ED8",
    bg2: "#06B6D4",
    glow: "#67E8F9",
    accent1: "#FFFFFF",
    accent2: "#BAE6FD",
    icon: `
      <polygon points="256,174 366,226 256,278 146,226" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="10" stroke-linejoin="round"/>
      <path d="M192,254 L192,312 C192,330 222,346 256,346 C290,346 320,330 320,312 L320,254 L256,286 Z"
            fill="url(#accent)" fill-opacity="0.88"/>
      <line x1="350" y1="234" x2="350" y2="306" stroke="#FDE68A" stroke-width="10" stroke-linecap="round"/>
      <circle cx="350" cy="316" r="11" fill="#FDE68A"/>
    `,
  },
  veli: {
    bg1: "#7C2D12",
    bg2: "#C2410C",
    glow: "#FDBA74",
    accent1: "#FEF08A",
    accent2: "#FED7AA",
    icon: `
      <path d="M256,348 C256,348 164,292 164,226 C164,192 190,168 220,168 C240,168 250,180 256,192 C262,180 272,168 292,168 C322,168 348,192 348,226 C348,292 256,348 256,348 Z"
            fill="url(#accent)" stroke="#FFFFFF" stroke-width="10" stroke-linejoin="round"/>
      <circle cx="232" cy="242" r="14" fill="#9A3412" fill-opacity="0.65"/>
      <circle cx="280" cy="242" r="14" fill="#9A3412" fill-opacity="0.65"/>
      <path d="M222,276 C234,292 278,292 290,276" fill="none" stroke="#9A3412" stroke-opacity="0.7" stroke-width="9" stroke-linecap="round"/>
    `,
  },
  kurum: {
    bg1: "#0F172A",
    bg2: "#334155",
    glow: "#38BDF8",
    accent1: "#FDE68A",
    accent2: "#38BDF8",
    icon: `
      <polygon points="256,158 358,214 154,214" fill="url(#accent)" stroke="#FFFFFF" stroke-width="8" stroke-linejoin="round"/>
      <rect x="176" y="216" width="160" height="16" rx="4" fill="#FFFFFF"/>
      <rect x="190" y="238" width="22" height="84" rx="5" fill="#E2E8F0"/>
      <rect x="245" y="238" width="22" height="84" rx="5" fill="#E2E8F0"/>
      <rect x="300" y="238" width="22" height="84" rx="5" fill="#E2E8F0"/>
      <rect x="166" y="324" width="180" height="20" rx="7" fill="#FFFFFF"/>
    `,
  },
};

function classifyTextToField(text) {
  const s = String(text || "").toLocaleLowerCase("tr-TR");
  if (!s) return null;
  if (s.includes("geometri") || s.includes("analitik")) return "geometri";
  if (s.includes("matematik") || s.includes("sayısal")) return "matematik";
  if (s.includes("fizik")) return "fizik";
  if (s.includes("kimya")) return "kimya";
  if (s.includes("biyoloji")) return "biyoloji";
  if (s.includes("fen")) return "fen";
  if (s.includes("türkçe") || s.includes("edebiyat") || s.includes("okuma") || s.includes("kitap")) return "turkce";
  if (s.includes("tarih") || s.includes("inkılap") || s.includes("vatandaşlık")) return "tarih";
  if (s.includes("coğrafya") || s.includes("seyahat")) return "cografya";
  if (s.includes("ingilizce") || s.includes("almanca") || s.includes("ydt") || s.includes("dil")) return "ingilizce";
  if (s.includes("bilişim") || s.includes("stem") || s.includes("kod") || s.includes("robotik") || s.includes("algoritma")) return "bilisim";
  if (s.includes("felsefe") || s.includes("rehber") || s.includes("danışman") || s.includes("koç") || s.includes("stres") || s.includes("psiko")) return "felsefe";
  if (s.includes("sınıf öğretmen") || s.includes("hayat bilgisi") || s.includes("ilkokul") || s.includes("müzik") || s.includes("görsel sanat") || s.includes("beden")) return "sinif";
  if (s.includes("veli")) return "veli";
  return null;
}

function resolveFieldKey(user) {
  // 1. Branch after "•" in full_name (primary for 10,000+ branch teachers)
  if (user.full_name && user.full_name.includes("•")) {
    const branch = user.full_name.split("•")[1] || "";
    const mapped = classifyTextToField(branch);
    if (mapped) return mapped;
  }

  // 2. Institution / Platform / Publisher roles always get institution emblem
  if (
    user.role === "platform" ||
    user.role === "education_institution" ||
    user.role === "education_platform" ||
    user.role === "publisher"
  ) {
    return "kurum";
  }

  // 3. First matching interest area from user_interests
  if (user.interest_area) {
    const mapped = classifyTextToField(user.interest_area);
    if (mapped) return mapped;
  }

  // 4. Role defaults
  if (user.role === "parent") return "veli";
  if (user.role === "student") return "ogrenci";
  return "sinif";
}

async function main() {
  loadEnv();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const rawPgUrl = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL;
  if (!supabaseUrl || !serviceKey || !rawPgUrl) {
    throw new Error("Missing Supabase or Postgres environment variables");
  }
  const pgUrl = rawPgUrl.replace(/([?&])sslmode=[^&]+(&|$)/, (_, p1, p2) => (p2 ? p1 : ""));

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

const GENERATED_IMAGES_DIR =
  "C:/Users/VICTUS/.gemini/antigravity/brain/1ea2411d-4fc0-4314-84d2-792823f6e5a3";

const GENERATED_IMAGES = {
  matematik: "math_education_avatar_1797804152810.jpg",
  geometri: "geometry_math_avatar_1797804153859.jpg",
  fizik: "physics_avatar_1797804155945.jpg",
  kimya: "chemistry_avatar_flask_1797804155055.jpg",
  biyoloji: "biology_avatar_dna_leaf_1797804154189.jpg",
  fen: "fen_bilimleri_avatar_1797804153460.jpg",
  turkce: "turkish_literature_avatar_1797804153133.jpg",
};

const uploadedUrls = {};
  const keys = Object.keys(FIELDS);
  for (const key of keys) {
    const generatedFile = GENERATED_IMAGES[key]
      ? path.join(GENERATED_IMAGES_DIR, GENERATED_IMAGES[key])
      : null;

    let webpBuf;
    if (generatedFile && fs.existsSync(generatedFile)) {
      webpBuf = await sharp(generatedFile)
        .resize(256, 256, { fit: "cover" })
        .webp({ quality: 92 })
        .toBuffer();
      console.log(`Using AI 3D image for ${key}`);
    } else {
      const svg = makeFieldSvg(FIELDS[key]);
      webpBuf = await sharp(Buffer.from(svg))
        .resize(256, 256)
        .webp({ quality: 92 })
        .toBuffer();
      console.log(`Using bespoke SVG emblem for ${key}`);
    }
    const storagePath = `community/fields/${key}.webp`;
    const { error } = await supabase.storage
      .from("avatars")
      .upload(storagePath, webpBuf, { contentType: "image/webp", upsert: true });
    if (error) throw error;
    const { data } = supabase.storage.from("avatars").getPublicUrl(storagePath);
    uploadedUrls[key] = data.publicUrl;
  }
  console.log(`Uploaded ${keys.length} field avatars to Supabase Storage.`);

  const client = new Client({ connectionString: pgUrl, ssl: { rejectUnauthorized: false } });
  await client.connect();

  const { rows: allUsers } = await client.query(`
    SELECT
      u.id,
      u.full_name,
      u.role,
      (
        SELECT ea.area_name
        FROM public.user_interests ui
        JOIN public.education_areas ea ON ea.id = ui.area_id
        WHERE ui.user_id = u.id
        ORDER BY ui.area_id ASC
        LIMIT 1
      ) AS interest_area
    FROM public.users u
    ORDER BY u.id
  `);

  const countsByField = {};
  const batchSize = 500;
  let updatedCount = 0;

  for (let offset = 0; offset < allUsers.length; offset += batchSize) {
    const chunk = allUsers.slice(offset, offset + batchSize);
    const values = [];
    const params = [];

    for (const u of chunk) {
      const fieldKey = resolveFieldKey(u);
      countsByField[fieldKey] = (countsByField[fieldKey] ?? 0) + 1;
      const avatarUrl = uploadedUrls[fieldKey];
      const b = params.length;
      values.push(`($${b + 1}::uuid, $${b + 2})`);
      params.push(u.id, avatarUrl);
    }

    const res = await client.query(
      `UPDATE public.users AS u
       SET avatar_url = v.avatar_url
       FROM (VALUES ${values.join(",")}) AS v(id, avatar_url)
       WHERE u.id = v.id`,
      params,
    );
    updatedCount += res.rowCount ?? 0;
  }

  const { rows: verifyRows } = await client.query(`
    SELECT
      count(*)::int AS total_users,
      count(*) FILTER (WHERE avatar_url IS NULL OR btrim(avatar_url) = '')::int AS missing_avatar,
      count(*) FILTER (WHERE avatar_url LIKE '%/community/fields/%')::int AS field_avatars
    FROM public.users
  `);

  await client.end();

  console.log(
    JSON.stringify(
      {
        profilesTargeted: allUsers.length,
        updatedCount,
        ...verifyRows[0],
        countsByField,
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error("Failed:", err);
  process.exit(1);
});
