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

const PHOTO_SOURCES = {
  math_desk: join(ARTIFACT_DIR, "math_desk_1797198935972.jpg"),
  science_lab: join(ARTIFACT_DIR, "science_lab_1797198931352.jpg"),
  coding_stem: join(ARTIFACT_DIR, "coding_stem_1797198937227.jpg"),
  books_study: join(ARTIFACT_DIR, "books_study_1797198937937.jpg"),
  reading_corner: join(ARTIFACT_DIR, "reading_corner_1797198980702.jpg"),
  classroom_graphs: join(ARTIFACT_DIR, "classroom_graphs_jpg_1797198983686.jpg"),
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
