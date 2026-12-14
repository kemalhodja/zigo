import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";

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

function escapeXml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function wrapLines(text, maxChars = 38, maxLines = 4) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length <= maxChars) {
      cur = (cur + " " + w).trim();
    } else {
      if (cur) lines.push(cur);
      cur = w;
      if (lines.length >= maxLines) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  return lines;
}

function slugify(str) {
  return String(str)
    .toLowerCase()
    .replaceAll("ğ", "g")
    .replaceAll("ü", "u")
    .replaceAll("ş", "s")
    .replaceAll("ı", "i")
    .replaceAll("ö", "o")
    .replaceAll("ç", "c")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 56);
}

function hashString(input) {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const PALETTES = {
  indigo: { bg1: "#0f172a", bg2: "#312e81", accent: "#a5b4fc", pill: "#3730a3", highlight: "#4f46e5" },
  emerald: { bg1: "#022c22", bg2: "#065f46", accent: "#6ee7b7", pill: "#047857", highlight: "#059669" },
  amber: { bg1: "#271406", bg2: "#92400e", accent: "#fcd34d", pill: "#b45309", highlight: "#d97706" },
  rose: { bg1: "#2e0614", bg2: "#9f1239", accent: "#fda4af", pill: "#be123c", highlight: "#e11d48" },
  sky: { bg1: "#082f49", bg2: "#075985", accent: "#7dd3fc", pill: "#0369a1", highlight: "#0284c7" },
  violet: { bg1: "#1e0b36", bg2: "#5b21b6", accent: "#c4b5fd", pill: "#6d28d9", highlight: "#7c3aed" },
};

async function renderQualityWebp(item, authorName) {
  const pal = PALETTES[item.palette || "indigo"];
  const titleLines = wrapLines(item.title, 28, 2);
  const titleSvg = titleLines
    .map(
      (l, i) =>
        `<text x="80" y="${210 + i * 52}" font-family="Segoe UI, Arial, sans-serif" font-size="42" font-weight="800" fill="#ffffff">${escapeXml(l)}</text>`,
    )
    .join("");

  let bodySvg = "";

  if (item.layout === "worked_problem") {
    const qLines = wrapLines(item.question, 46, 3);
    const qSvg = qLines
      .map(
        (l, i) =>
          `<text x="115" y="${350 + i * 34}" font-family="Segoe UI, Arial, sans-serif" font-size="25" font-weight="700" fill="#f8fafc">${escapeXml(l)}</text>`,
      )
      .join("");
    const stepsSvg = item.steps
      .slice(0, 3)
      .map((st, idx) => {
        const y = 490 + idx * 116;
        const wl = wrapLines(st, 42, 2);
        const tSvg = wl
          .map(
            (line, wi) =>
              `<text x="155" y="${y + 40 + wi * 30}" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="700" fill="#0f172a">${escapeXml(line)}</text>`,
          )
          .join("");
        return `
          <rect x="80" y="${y}" width="920" height="96" rx="22" fill="#ffffff" fill-opacity="0.97"/>
          <circle cx="118" cy="${y + 48}" r="16" fill="${pal.highlight}"/>
          <text x="118" y="${y + 55}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="800" fill="#ffffff">${idx + 1}</text>
          ${tSvg}
        `;
      })
      .join("");

    bodySvg = `
      <rect x="80" y="295" width="920" height="168" rx="24" fill="#0f172a" fill-opacity="0.65" stroke="${pal.accent}" stroke-opacity="0.45"/>
      <text x="115" y="320" font-family="Segoe UI, Arial, sans-serif" font-size="17" font-weight="800" fill="${pal.accent}">ÖRNEK SORU</text>
      ${qSvg}
      ${stepsSvg}
      <rect x="80" y="852" width="920" height="72" rx="20" fill="#10b981"/>
      <text x="540" y="897" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="800" fill="#ffffff">${escapeXml(item.answer)}</text>
    `;
  } else if (item.layout === "vs_matrix") {
    const rowsSvg = item.rows
      .slice(0, 3)
      .map(([leftText, rightText], idx) => {
        const y = 395 + idx * 165;
        const lWrap = wrapLines(leftText, 21, 3);
        const rWrap = wrapLines(rightText, 21, 3);
        const lSvg = lWrap
          .map(
            (w, wi) =>
              `<text x="112" y="${y + 48 + wi * 32}" font-family="Segoe UI, Arial, sans-serif" font-size="23" font-weight="700" fill="#0f172a">${escapeXml(w)}</text>`,
          )
          .join("");
        const rSvg = rWrap
          .map(
            (w, wi) =>
              `<text x="582" y="${y + 48 + wi * 32}" font-family="Segoe UI, Arial, sans-serif" font-size="23" font-weight="700" fill="#0f172a">${escapeXml(w)}</text>`,
          )
          .join("");
        return `
          <rect x="80" y="${y}" width="445" height="142" rx="22" fill="#ffffff" fill-opacity="0.97"/>
          <rect x="555" y="${y}" width="445" height="142" rx="22" fill="#ffffff" fill-opacity="0.97"/>
          ${lSvg}
          ${rSvg}
        `;
      })
      .join("");

    bodySvg = `
      <rect x="80" y="308" width="445" height="64" rx="18" fill="${pal.highlight}"/>
      <text x="302" y="349" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="800" fill="#ffffff">${escapeXml(item.leftLabel)}</text>
      <rect x="555" y="308" width="445" height="64" rx="18" fill="#0f172a" stroke="${pal.accent}" stroke-opacity="0.5"/>
      <text x="777" y="349" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="800" fill="${pal.accent}">${escapeXml(item.rightLabel)}</text>
      ${rowsSvg}
    `;
  } else {
    const fLines = wrapLines(item.formula, 34, 2);
    const fSvg = fLines
      .map(
        (l, i) =>
          `<text x="540" y="${380 + i * 48}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="36" font-weight="800" fill="#ffffff">${escapeXml(l)}</text>`,
      )
      .join("");
    const whyLines = wrapLines(item.why, 44, 3);
    const whySvg = whyLines
      .map(
        (l, i) =>
          `<text x="115" y="${558 + i * 34}" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="700" fill="#0f172a">${escapeXml(l)}</text>`,
      )
      .join("");
    const trapLines = wrapLines(item.trap, 44, 3);
    const trapSvg = trapLines
      .map(
        (l, i) =>
          `<text x="115" y="${758 + i * 34}" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="700" fill="#7f1d1d">${escapeXml(l)}</text>`,
      )
      .join("");

    bodySvg = `
      <rect x="80" y="305" width="920" height="156" rx="26" fill="${pal.highlight}" stroke="#ffffff" stroke-opacity="0.25"/>
      <text x="540" y="338" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="800" fill="${pal.accent}">ALTIN KURAL / FORMÜL</text>
      ${fSvg}

      <rect x="80" y="485" width="920" height="175" rx="24" fill="#ffffff" fill-opacity="0.97"/>
      <text x="115" y="520" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="800" fill="${pal.highlight}">MANTIĞI VE KULLANIMI</text>
      ${whySvg}

      <rect x="80" y="685" width="920" height="175" rx="24" fill="#fef2f2" stroke="#fca5a5" stroke-width="2"/>
      <text x="115" y="720" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="800" fill="#b91c1c">SINAV TUZAĞI — DİKKAT!</text>
      ${trapSvg}
    `;
  }

  const svg = `
    <svg width="1080" height="1080" viewBox="0 0 1080 1080" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${pal.bg1}"/>
          <stop offset="100%" stop-color="${pal.bg2}"/>
        </linearGradient>
      </defs>
      <rect width="1080" height="1080" fill="url(#bg)"/>
      <circle cx="980" cy="120" r="240" fill="${pal.accent}" fill-opacity="0.12"/>
      <circle cx="80" cy="980" r="220" fill="#ffffff" fill-opacity="0.05"/>

      <rect x="80" y="82" width="440" height="48" rx="24" fill="${pal.pill}" stroke="${pal.accent}" stroke-opacity="0.45"/>
      <text x="300" y="114" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="800" fill="${pal.accent}">${escapeXml(item.badge)}</text>

      ${titleSvg}
      ${bodySvg}

      <rect x="80" y="948" width="920" height="68" rx="20" fill="#0f172a" fill-opacity="0.52"/>
      <text x="115" y="990" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="800" fill="${pal.accent}">${escapeXml(authorName)}</text>
      <text x="965" y="990" text-anchor="end" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="#cbd5e1">Zigo Branş Ders Notu</text>
    </svg>
  `;

  return sharp(Buffer.from(svg)).webp({ quality: 89 }).toBuffer();
}

const QUALITY_POSTS_V5 = [
  // 1. elif.karahan.mat (3)
  {
    email: "elif.karahan.mat@community.zigo.app", area: "AYT Matematik", grade: "12. Sınıf", palette: "indigo",
    layout: "worked_problem", badge: "AYT Matematik • Diziler",
    title: "Aritmetik Dizide Terimler Toplamı",
    caption: "Aritmetik dizide baştan ve sondan eşit uzaklıktaki terimlerin toplamı birbirine eşittir. Ortanca terimi bularak 15 saniyede sonuca gidin.",
    question: "Bir (aₙ) aritmetik dizisinde a₃ + a₁₁ = 24 ise bu dizinin ilk 13 teriminin toplamı (S₁₃) kaçtır?",
    steps: ["İndisler toplamı 3 + 11 = 14 → Ortanca terim a₇'dir: a₃ + a₁₁ = 2·a₇ = 24", "Buradan a₇ = 12 bulunur", "İlk 13 terim toplamı: S₁₃ = 13 · a₇ = 13 × 12"],
    answer: "Cevap: S₁₃ = 156",
  },
  {
    email: "elif.karahan.mat@community.zigo.app", area: "TYT Matematik", grade: "9-12. Sınıf", palette: "emerald",
    layout: "formula_sheet", badge: "TYT Matematik • Kümeler",
    title: "İki ve Üç Kümenin Birleşim Eleman Sayısı",
    caption: "Küme problemlerinde kesişim bölgesini iki kez saymamak için Venn şemasında önce en içteki kesişimi doldurun.",
    formula: "s(A ∪ B) = s(A) + s(B) - s(A ∩ B)",
    why: "Sınıf mevcudu sorularında 'her iki dersi seçenler' önce ortaya yazılır, ardından sadece A ve sadece B bölgeleri çıkarılarak bulunur.",
    trap: "'En az birini bilenler' A ∪ B demektir; hiç bilmeyenler varsa evrensel küme E = s(A ∪ B) + s((A ∪ B)') olur!",
  },
  {
    email: "elif.karahan.mat@community.zigo.app", area: "AYT Matematik", grade: "12. Sınıf", palette: "sky",
    layout: "vs_matrix", badge: "AYT Matematik • Limit",
    title: "Limitin Varlığı vs Süreklilik Şartı",
    caption: "Bir noktada limitin olması için sağ ve sol limitlerin eşit olması yeterlidir; süreklilik için ise o noktadaki f(a) değeri de limite eşit olmalıdır.",
    leftLabel: "Limit Varlığı (x → a)", rightLabel: "Süreklilik (x = a)",
    rows: [
      ["Sağ limit = Sol limit olmalıdır", "Limit var AND f(a) tanımlı olmalıdır"],
      ["f(a) değerinin tanımlı olması şart değil", "Sağ limit = Sol limit = f(a) olmalıdır"],
      ["Grafikte içi boş halka olabilir", "Grafikte kopma veya sıçrama olmaz"],
    ],
  },

  // 2. caner.ozkan.fizik (3)
  {
    email: "caner.ozkan.fizik@community.zigo.app", area: "AYT Fizik", grade: "11-12. Sınıf", palette: "sky",
    layout: "worked_problem", badge: "AYT Fizik • Çembersel Hareket",
    title: "Yatay Virajda Maksimum Güvenli Hız",
    caption: "Araç yatay virajı savrulmadan dönerken merkezcil kuvveti tekerlekler ile yol arasındaki sürtünme kuvveti sağlar; kütleden bağımsızdır!",
    question: "Sürtünme katsayısı k = 0,5 olan 80 m yarıçaplı yatay virajda aracın güvenle dönebileceği en büyük hız nedir? (g = 10 m/s²)",
    steps: ["Merkezcil kuvvet sürtünmeye eşitlenir: m·v² / r = k·m·g", "Kütleler (m) sadeleşir: v² = k · g · r", "v² = 0,5 × 10 × 80 = 400 → √400 alınır"],
    answer: "Cevap: v_max = 20 m/s (72 km/sa)",
  },
  {
    email: "caner.ozkan.fizik@community.zigo.app", area: "TYT Fizik", grade: "10-12. Sınıf", palette: "amber",
    layout: "formula_sheet", badge: "TYT Fizik • Mercekler",
    title: "İnce Kenarlı ve Kalın Kenarlı Mercek Odaklama",
    caption: "İnce kenarlı (yakınsak) mercek paralel ışınları odakta toplar; kalın kenarlı (ıraksak) mercek ise uzantısı odaktan geçecek şekilde dağıtır.",
    formula: "1/f = 1/d_c + 1/d_g  |  Kalın Kenarlıda Görüntü Daima Düz-Küçük",
    why: "Hipermetrop göz kusuru ince kenarlı mercekle, miyop göz kusuru ise kalın kenarlı mercekle düzeltilir.",
    trap: "Merceğin kırıcılık indisi ortamdan küçükse (ör. su içinde hava merceği) mercek karakter değiştirir!",
  },
  {
    email: "caner.ozkan.fizik@community.zigo.app", area: "AYT Fizik", grade: "12. Sınıf", palette: "indigo",
    layout: "vs_matrix", badge: "AYT Fizik • Dalga Mekaniği",
    title: "Çift Yarıkta (Young) vs Tek Yarıkta Kırınım",
    caption: "Çift yarıkta tüm aydınlık saçaklar eşit parlaklıkta ve eşit genişliktedir; tek yarıkta ise merkezi aydınlık saçak 2 kat geniştir.",
    leftLabel: "Çift Yarık (Young)", rightLabel: "Tek Yarıkta Kırınım",
    rows: [
      ["Merkezi aydınlık genişliği = Δx", "Merkezi aydınlık genişliği = 2·Δx"],
      ["Aydınlık saçaklar eşit parlaklıktadır", "Merkezden uzaklaştıkça parlaklık azalır"],
      ["Δx = (L · λ) / (d · n)", "Δx = (L · λ) / (w · n)"],
    ],
  },

  // 3. burak.ertas.kimya (3)
  {
    email: "burak.ertas.kimya@community.zigo.app", area: "AYT Kimya", grade: "11-12. Sınıf", palette: "emerald",
    layout: "worked_problem", badge: "AYT Kimya • Entalpi",
    title: "Hess Yasası ile Tepkime Entalpisi Bulma",
    caption: "Bir tepkime ters çevrilirse ΔH işaret değiştirir; bir katsayı ile çarpılırsa ΔH da aynı sayı ile çarpılır.",
    question: "C + O₂ → CO₂ (ΔH₁ = -393 kJ) ve CO + ½O₂ → CO₂ (ΔH₂ = -283 kJ) ise C + ½O₂ → CO tepkimesinin ΔH değeri nedir?",
    steps: ["1. tepkime olduğu gibi alınır: ΔH₁ = -393 kJ", "CO sağda gerektiği için 2. tepkime ters çevrilir: ΔH₂' = +283 kJ", "Taraf tarafa toplanınca ΔH = -393 + 283"],
    answer: "Cevap: ΔH = -110 kJ (Ekzotermik)",
  },
  {
    email: "burak.ertas.kimya@community.zigo.app", area: "TYT Kimya", grade: "10-12. Sınıf", palette: "sky",
    layout: "formula_sheet", badge: "TYT Kimya • Derişim",
    title: "Kütlece Yüzde Derişim Hesaplama",
    caption: "Çözelti kütlesi = Çözünen + Çözücüdür! Paydaya sadece suyu değil, toplam çözelti kütlesini yazmayı unutmayın.",
    formula: "%C = (m_çözünen / m_çözelti) × 100",
    why: "40 g tuz ve 160 g su karıştırıldığında çözelti 200 g olur: (40 / 200) × 100 = %20'lik çözelti elde edilir.",
    trap: "Çözeltiden su buharlaştırıldığında çözünen (tuz/şeker) kütlesi değişmez, sadece toplam çözelti kütlesi azalır!",
  },
  {
    email: "burak.ertas.kimya@community.zigo.app", area: "AYT Kimya", grade: "12. Sınıf", palette: "rose",
    layout: "vs_matrix", badge: "AYT Kimya • Organik",
    title: "Aldehit ve Keton Fonksiyonel Grup Farkı",
    caption: "Her ikisi de karbonil (C=O) grubu içerir; ancak aldehitte karbonile en az bir hidrojen bağlıyken ketonda iki taraf da alkildir.",
    leftLabel: "ALDEHİT (R-CHO)", rightLabel: "KETON (R-CO-R')",
    rows: [
      ["Tollens ve Fehling ile yükseltgenir", "Tollens ve Fehling ile tepkime vermez"],
      ["En küçük üyesi 1 karbonludur (Metanal)", "En küçük üyesi 3 karbonludur (Propanon)"],
      ["Yükseltgenince karboksilik asit oluşur", "İndirgenince sekonder alkol oluşur"],
    ],
  },

  // 4. selin.tunc.bio (3)
  {
    email: "selin.tunc.bio@community.zigo.app", area: "AYT Biyoloji", grade: "11. Sınıf", palette: "emerald",
    layout: "worked_problem", badge: "AYT Biyoloji • Dolaşım",
    title: "Büyük ve Küçük Kan Dolaşımı Yolu",
    caption: "Küçük dolaşım kalp ile akciğer arasında kanı temizler; büyük dolaşım ise temiz kanı tüm vücuda dağıtır.",
    question: "Sağ karıncıktan çıkan kirli kan, sol kulakçığa dönene kadar hangi organ ve damarlardan geçer?",
    steps: ["Sağ karıncık kasılır → Kan Akciğer Atardamarı ile çıkar", "Akciğer kılcallarında CO₂ verilir, O₂ alınır (temizlenir)", "Temiz kan Akciğer Toplardamarı ile Sol Kulakçığa döner"],
    answer: "Küçük Dolaşım: Sağ Karıncık → Akciğer → Sol Kulakçık",
  },
  {
    email: "selin.tunc.bio@community.zigo.app", area: "TYT Biyoloji", grade: "9-12. Sınıf", palette: "violet",
    layout: "formula_sheet", badge: "TYT Biyoloji • Organeller",
    title: "Çift Zarlı, Tek Zarlı ve Zarsız Organeller",
    caption: "Prokaryot canlılarda (bakteri ve arkeler) zarlı hiçbir organel bulunmaz; yalnızca zarsız Ribozom vardır.",
    formula: "Zarsız: Ribozom, Sentrozom | Çift Zarlı: Mitokondri, Plastitler",
    why: "Tek zarlı organeller: Endoplazmik Retikulum, Golgi, Lizozom, Koful ve Peroksizomdur.",
    trap: "Mitokondri ve kloroplastın kendine ait halkasal DNA'sı, RNA'sı ve ribozomu vardır; gerektiğinde çekirdek kontrolünde çoğalabilirler!",
  },
  {
    email: "selin.tunc.bio@community.zigo.app", area: "AYT Biyoloji", grade: "11-12. Sınıf", palette: "amber",
    layout: "vs_matrix", badge: "AYT Biyoloji • Bağışıklık",
    title: "Aktif Bağışıklık vs Pasif Bağışıklık",
    caption: "Aşı hastalanmadan önce koruyucu olarak uygulanır ve uzun sürelidir; serum ise hastalık anında hazır antikor verir.",
    leftLabel: "AKTİF (Aşı / Hastalığı Geçirme)", rightLabel: "PASİF (Serum / Anne Sütü)",
    rows: [
      ["Vücut kendi antikorunu üretir", "Hazır antikor dışarıdan verilir"],
      ["Bellek hücreleri oluşur, uzun sürelidir", "Bellek hücresi oluşmaz, kısa sürelidir"],
      ["Hastalanmadan önce (koruyucu) yapılır", "Hastalık sırasında (tedavi amaçlı) verilir"],
    ],
  },

  // 5. zeynep.aksoy.tr (3)
  {
    email: "zeynep.aksoy.tr@community.zigo.app", area: "TYT Türkçe", grade: "8-12. Sınıf", palette: "rose",
    layout: "worked_problem", badge: "TYT Türkçe • Sözcük Yapısı",
    title: "Belirtme Hal Eki (-i) ile İyelik Eki (-i) Ayrımı",
    caption: "Sözcüğün başına 'Onun' getirdiğinizde anlamlıysa iyelik eki, 'Neyi / Kimi?' sorusuna yanıt veriyorsa belirtme hal ekidir!",
    question: "'Evi geçen hafta temizledik.' ve 'Evi okulun hemen yanındaymış.' cümlelerindeki '-i' eklerinin görevi nedir?",
    steps: ["1. cümle: 'Neyi temizledik?' → 'Evi' (Belirtme Hal Eki)", "2. cümle: '(Onun) evi okulun yanındaymış' → Sahiplik bildirir (İyelik Eki)", "İki ek aynı sözcükte de gelebilir: 'Ev-i-ni' (önce iyelik, sonra hal eki)"],
    answer: "Cevap: 1. Belirtme Hal Eki  |  2. 3. Tekil İyelik Eki",
  },
  {
    email: "zeynep.aksoy.tr@community.zigo.app", area: "TYT Türkçe", grade: "8-12. Sınıf", palette: "indigo",
    layout: "formula_sheet", badge: "TYT Türkçe • Noktalama",
    title: "İki Nokta (:) Sonrası Büyük mü Küçük mü?",
    caption: "İki noktadan sonra tam bir cümle geliyorsa büyük harfle, yalnızca örnekler sıralanıyorsa küçük harfle başlanır!",
    formula: "Cümle gelirse BÜYÜK  |  Örnek sıralanırsa küçük",
    why: "Örnek: 'Masanın üstünde şunlar vardı: kalem, defter, silgi.' (küçük). 'Size tek tavsiyem var: Düzenli tekrar yapın.' (büyük).",
    trap: "Özel isimle başlayan örnekler (ör. 'Ankara, İzmir') cümle olmasa bile özel ad olduğu için büyük harfle başlar!",
  },
  {
    email: "zeynep.aksoy.tr@community.zigo.app", area: "TYT Türkçe", grade: "9-12. Sınıf", palette: "sky",
    layout: "vs_matrix", badge: "TYT Türkçe • Cümle Türleri",
    title: "Sıralı Cümle ve Bağlı Cümle Farkı",
    caption: "Birden fazla yüklem virgül veya noktalı virgülle ayrılıyorsa Sıralı, bağlaçla (ve, ama, fakat, çünkü) bağlanıyorsa Bağlı cümledir.",
    leftLabel: "Sıralı Cümle", rightLabel: "Bağlı Cümle",
    rows: [
      ["Yüklemler (,) veya (;) ile ayrılır", "Yüklemler bağlaç ile birbirine bağlanır"],
      ["Geldi, notları aldı, hemen çıktı.", "Çok çalıştı ama sınavda heyecanlandı."],
      ["Öğe ortaklığı varsa Bağımlı Sıralı olur", "Bağlaç çıkarılıp (,) konursa Sıralı olur"],
    ],
  },

  // 6. tolga.avci.geo (3)
  {
    email: "tolga.avci.geo@community.zigo.app", area: "TYT Geometri", grade: "9-12. Sınıf", palette: "indigo",
    layout: "worked_problem", badge: "Geometri • Açıortay",
    title: "İç Açıortay Teoremi ile Kenar Bulma",
    caption: "Üçgende iç açıortay, karşı kenarı yan kenarların uzunluklarıyla doğru orantılı parçalara böler.",
    question: "ABC üçgeninde [AD] iç açıortaydır. |AB| = 6 cm, |AC| = 9 cm ve |BD| = 4 cm ise |DC| kaç cm'dir?",
    steps: ["İç açıortay oranı: |AB| / |BD| = |AC| / |DC|", "Değerleri yerleştir: 6 / 4 = 9 / |DC|", "İçler-dışlar çarpımı: 6 · |DC| = 36"],
    answer: "Cevap: |DC| = 6 cm",
  },
  {
    email: "tolga.avci.geo@community.zigo.app", area: "AYT Geometri", grade: "11-12. Sınıf", palette: "emerald",
    layout: "formula_sheet", badge: "Geometri • Analitik",
    title: "İki Nokta Arasındaki Uzaklık ve Orta Nokta",
    caption: "Koordinat düzleminde iki nokta arası uzaklık aslında Pisagor teoreminin ta kendisidir.",
    formula: "|AB| = √[(x₂ - x₁)² + (y₂ - y₁)²]",
    why: "Orta nokta koordinatları ise apsislerin ve ordinatların aritmetik ortalamasıdır: ((x₁+x₂)/2 , (y₁+y₂)/2).",
    trap: "Üçgenin ağırlık merkezi G koordinatları bulunurken 2'ye değil, 3 köşenin toplamını 3'e bölmeyi unutmayın!",
  },
  {
    email: "tolga.avci.geo@community.zigo.app", area: "TYT Geometri", grade: "10-12. Sınıf", palette: "amber",
    layout: "vs_matrix", badge: "Geometri • Benzerlik",
    title: "Benzerlik Oranı (k) vs Alan Oranı (k²)",
    caption: "İki üçgen benzerse çevreleri ve yükseklikleri oranı k iken, alanları oranı benzerlik oranının karesine (k²) eşittir!",
    leftLabel: "Uzunluk & Çevre Oranı", rightLabel: "Alan & Hacim Oranı",
    rows: [
      ["Kenar, yükseklik, açıortay oranı = k", "Alanlar oranı = k²"],
      ["Çevre(ABC) / Çevre(DEF) = k", "Katı cisimlerde Hacim oranı = k³"],
      ["Örnek: k = 1/2 ise çevre yarıya iner", "Örnek: k = 1/2 ise alan 1/4'e iner"],
    ],
  },

  // 7. ayse.kilic.edeb (3)
  {
    email: "ayse.kilic.edeb@community.zigo.app", area: "AYT Edebiyat", grade: "11-12. Sınıf", palette: "rose",
    layout: "worked_problem", badge: "AYT Edebiyat • Söz Sanatları",
    title: "Teşbih (Benzetme) vs İstiare (Eğretileme)",
    caption: "Benzeyen ve kendisine benzetilen birlikte verilirse Teşbih; sadece biri söylenip diğeri gizlenirse İstiare olur.",
    question: "'Aslan gibi askerler' ve 'Aslanlar cephede savaştı' ifadelerindeki söz sanatları nelerdir?",
    steps: ["1. ifade: Asker (benzeyen) + Aslan (kendisine benzetilen) ikisi de var → Teşbih", "2. ifade: 'Asker' söylenmemiş, yalnızca 'Aslanlar' denmiş → Açık İstiare", "İnsana ait özellik doğaya verilirse Kapalı İstiare (Kişileştirme) olur"],
    answer: "Cevap: 1. Teşbih  |  2. Açık İstiare",
  },
  {
    email: "ayse.kilic.edeb@community.zigo.app", area: "AYT Edebiyat", grade: "12. Sınıf", palette: "violet",
    layout: "formula_sheet", badge: "AYT Edebiyat • Halk Edebiyatı",
    title: "Aşık Tarzı Halk Şiiri Nazım Biçimleri",
    caption: "Koşma ve Semai arasındaki temel fark hece ölçüsüdür: Koşma 11'li, Semai ise 8'li hece ölçüsüyle söylenir.",
    formula: "Koşma: 11'li Hece | Semai & Varsağı: 8'li Hece",
    why: "Varsağı'da 'bre, hey, behey' gibi yiğitçe ünlemler bulunur. Destan ise 11'li heceyle yazılan en uzun halk şiiridir.",
    trap: "Mani ve Türkü Aşık edebiyatı değil, Anonim Halk Edebiyatı nazım biçimleridir!",
  },
  {
    email: "ayse.kilic.edeb@community.zigo.app", area: "AYT Edebiyat", grade: "12. Sınıf", palette: "indigo",
    layout: "vs_matrix", badge: "AYT Edebiyat • Anlatım Teknikleri",
    title: "İç Monolog vs Bilinç Akışı Tekniği",
    caption: "Modern romanda karakterin iç dünyası verilirken mantıklı bir sıra varsa İç Monolog, çağrışımlarla kopuk gidiyorsa Bilinç Akışıdır.",
    leftLabel: "İç Monolog (İç Konuşma)", rightLabel: "Bilinç Akışı",
    rows: [
      ["Dil bilgisi ve mantık kurallarına uyar", "Kuralsız, kopuk ve çağrışımsal cümleler"],
      ["Düzenli bir iç ses konuşması vardır", "Düşünceler arası ani zaman/mekan atlamaları"],
      ["Okuyucu düşünce akışını rahatça izler", "Oğuz Atay, Yusuf Atılgan'da sık görülür"],
    ],
  },

  // 8. serkan.polat.tarih (3)
  {
    email: "serkan.polat.tarih@community.zigo.app", area: "TYT Tarih", grade: "9-12. Sınıf", palette: "amber",
    layout: "worked_problem", badge: "Tarih • İslam Tarihi",
    title: "Türklerin İslamiyeti Kabulü ve Talas Savaşı",
    caption: "751 Talas Savaşı'nda Karluk Türklerinin Abbasileri desteklemesi, Türk-İslam tarihinin başlangıç noktası kabul edilir.",
    question: "751 Talas Savaşı'nın dünya kültür ve medeniyet tarihine en önemli katkısı nedir?",
    steps: ["Savaş Abbasiler ile Çin ordusu arasında Orta Asya hakimiyeti için yapıldı", "Türklerin desteğiyle Çin yenildi ve Orta Asya'nın Çinlileşmesi önlendi", "Çinli esirlerden öğrenilen kağıt yapımı Semerkant üzerinden dünyaya yayıldı"],
    answer: "Sonuç: Türk-İslam ilişkileri başladı ve kağıt Batı'ya taşındı",
  },
  {
    email: "serkan.polat.tarih@community.zigo.app", area: "AYT Tarih", grade: "11-12. Sınıf", palette: "indigo",
    layout: "formula_sheet", badge: "AYT Tarih • Atatürk Dönemi",
    title: "Türk Dış Politikası: Montrö ve Hatay Süreci",
    caption: "1936 Montrö Boğazlar Sözleşmesi ile Boğazlar Komisyonu kaldırılmış ve Boğazlarda tam Türk egemenliği sağlanmıştır.",
    formula: "1936 Montrö (Boğazlar)  |  1939 Hatay'ın Anavatana Katılması",
    why: "Atatürk'ün 'Şahsi meselem' dediği Hatay sorunu, 1938'de Hatay Devleti'nin kurulması ve 1939'da Meclis kararıyla Türkiye'ye katılmasıyla çözüldü.",
    trap: "1926 Ankara Antlaşması ile Musul'un Irak'a bırakılması Misak-ı Milli'den verilen son tavizdir!",
  },
  {
    email: "serkan.polat.tarih@community.zigo.app", area: "TYT Tarih", grade: "10-12. Sınıf", palette: "emerald",
    layout: "vs_matrix", badge: "Tarih • Ekonomi",
    title: "Lonca Teşkilatı vs Gedik Sistemi",
    caption: "Osmanlı esnaf örgütlenmesi olan Lonca, hem kalite kontrolü hem mesleki eğitim (çırak-kalfa-usta) görevini üstlenmiştir.",
    leftLabel: "Lonca Teşkilatı", rightLabel: "Narh ve Gedik Sistemi",
    rows: [
      ["Esnaf dayanışma ve üretim kontrol birimi", "Narh: Fiyat tavanı belirleme uygulaması"],
      ["Kalitesiz mal üretimini (standardı) denetler", "Gedik: Dükkan açma ve iş yapma ruhsatı"],
      ["Kethüda ve Yiğitbaşı yöneticileridir", "1838 Balta Limanı ile lonca gücü zayıfladı"],
    ],
  },

  // 9. gamze.ozturk.cog (3)
  {
    email: "gamze.ozturk.cog@community.zigo.app", area: "TYT Coğrafya", grade: "9-12. Sınıf", palette: "sky",
    layout: "worked_problem", badge: "TYT Coğrafya • Sıcaklık",
    title: "Yükseltiye Bağlı Gerçek ve İndirgenmiş Sıcaklık",
    caption: "Troposferde her 200 metre yukarı çıkıldıkça sıcaklık ortalama 1°C azalır. İndirgenmiş sıcaklıkta tüm yerler 0 metre deniz seviyesinde kabul edilir.",
    question: "1600 metre yükseklikteki bir merkezin gerçek sıcaklığı 10°C ise deniz seviyesine indirgenmiş sıcaklığı kaç °C'dir?",
    steps: ["Yükselti farkı 1600 m → Her 200 m'de 1°C değişir: 1600 / 200 = 8°C", "Deniz seviyesine inildikçe hava ısınır (+8°C eklenir)", "İndirgenmiş sıcaklık = 10°C + 8°C"],
    answer: "Cevap: 18°C",
  },
  {
    email: "gamze.ozturk.cog@community.zigo.app", area: "AYT Coğrafya", grade: "11-12. Sınıf", palette: "emerald",
    layout: "formula_sheet", badge: "AYT Coğrafya • Çevre & Kaynak",
    title: "Dünya ve Türkiye'de Önemli Boğazlar & Kanallar",
    caption: "Boğazlar doğal su yollarıdır; Kanallar ise insan eliyle açılan stratejik su yollarıdır (Süveyş, Panama, Kiel, Korint).",
    formula: "Süveyş (Akdeniz-Kızıldeniz) | Panama (Atlas-Büyük Okyanus)",
    why: "Süveyş Kanalı'nın açılmasıyla Ümit Burnu'nun önemi azalmış, Akdeniz limanları yeniden canlanmıştır.",
    trap: "Hürmüz Boğazı Basra Körfezi çıkışında yer alır ve dünya petrol ticaretinin en kritik geçididir!",
  },
  {
    email: "gamze.ozturk.cog@community.zigo.app", area: "TYT Coğrafya", grade: "9-12. Sınıf", palette: "rose",
    layout: "vs_matrix", badge: "TYT Coğrafya • Rüzgarlar",
    title: "Alçak Basınç (Siklon) vs Yüksek Basınç (Antisiklon)",
    caption: "Alçak basınçta hava yükselir, soğur ve yağış getirir; yüksek basınçta hava alçalır, ısınır ve gökyüzü açıktır.",
    leftLabel: "Alçak Basınç (AB)", rightLabel: "Yüksek Basınç (YB)",
    rows: [
      ["Hava hareketi çevreden merkeze (yükselici)", "Hava hareketi merkezden çevreye (alçalıcı)"],
      ["Bulutluluk ve yağış ihtimali yüksektir", "Hava genellikle açık, güneşli veya ayazdır"],
      ["Kuzey Yarımküre'de saat yönü tersi sapar", "Kuzey Yarımküre'de saat yönünde sapar"],
    ],
  },

  // 10. pelin.eren.felsefe (3)
  {
    email: "pelin.eren.felsefe@community.zigo.app", area: "TYT Felsefe", grade: "10-12. Sınıf", palette: "violet",
    layout: "worked_problem", badge: "TYT Felsefe • Sanat",
    title: "Sanat Felsefesinde Estetik Yargının Özelliği",
    caption: "Sanat eseri fayda gözetmez; pratik bir yarar amacı taşımadan yalnızca estetik haz uyandırır.",
    question: "Kant'a göre 'Bu tablo güzeldir' yargısını mantık ve ahlak yargılarından ayıran temel özellik nedir?",
    steps: ["Bilgi yargıları doğru/yanlış, ahlak yargıları iyi/kötü ölçütünü kullanır", "Estetik yargı 'çıkarsız bir hoşlanma'ya dayanır (maddi beklenti yoktur)", "Öznel olmasına rağmen herkesin beğenisini bekleyen evrensel bir iddia taşır"],
    answer: "Kavram: Çıkarsız Estetik Haz (Kant)",
  },
  {
    email: "pelin.eren.felsefe@community.zigo.app", area: "TYT Felsefe", grade: "11-12. Sınıf", palette: "indigo",
    layout: "formula_sheet", badge: "TYT Felsefe • İlk Çağ",
    title: "Sofistler ve Sokrates'in Bilgi Tartışması",
    caption: "Sofistler (Protagoras, Gorgias) bilginin kişiden kişiye değiştiğini (Rölativizm) savunurken Sokrates evrensel doğruyu savunur.",
    formula: "Protagoras: 'İnsan her şeyin ölçüsüdür'  |  Sokrates: 'Sorgulanmamış hayat yaşanmaz'",
    why: "Sokrates karşısındakine sorular sorarak doğuştan var olan bilgiyi açığa çıkarma yöntemine (Doğurtma / Maiotik) başvurur.",
    trap: "Sokrates hiçbir yazılı eser bırakmamıştır; düşüncelerini öğrencisi Platon'un diyaloglarından öğreniyoruz!",
  },
  {
    email: "pelin.eren.felsefe@community.zigo.app", area: "TYT Felsefe", grade: "10-12. Sınıf", palette: "amber",
    layout: "vs_matrix", badge: "TYT Felsefe • Varlık",
    title: "Platon'un İdealar Kuramı vs Aristoteles",
    caption: "Platon gerçek varlığı duyular dünyasının dışındaki 'İdealar'da ararken, Aristoteles özü (formu) bizzat maddenin içinde görür.",
    leftLabel: "PLATON (İdealar Dünyası)", rightLabel: "ARİSTOTELES (Madde ve Form)",
    rows: [
      ["Asıl gerçeklik değişmeyen İdealardır", "Gerçeklik tekil nesnelerin kendisindedir"],
      ["Duyular dünyası ideaların gölgesidir", "Form (öz) maddenin içindedir, ayrı değildir"],
      ["Bilgiye akıl yoluyla hatırlama (anamnesis) ile ulaşılır", "Gözlem ve mantık (tümdengelim) esastır"],
    ],
  },

  // 11. melis.korkmaz.eng (3)
  {
    email: "melis.korkmaz.eng@community.zigo.app", area: "5-8. Sınıf İngilizce", grade: "LGS & YDT", palette: "sky",
    layout: "worked_problem", badge: "İngilizce • Gerund & Infinitive",
    title: "'Stop doing' vs 'Stop to do' Anlam Farkı",
    caption: "Bazı fiiller arkalarından V-ing (Gerund) veya to+V1 (Infinitive) aldıklarında cümlenin anlamı tamamen değişir!",
    question: "'He stopped _____ coffee because his doctor advised it.' vs 'On the way home, he stopped _____ a coffee.'",
    steps: ["1. cümle: Doktor tavsiyesiyle kahve içmeyi bıraktı → eylemi sonlandırmak: drinking", "2. cümle: Eve giderken kahve almak için durdu → amaç bildirmek: to buy", "Benzer ikililer: remember doing (hatırlamak) vs remember to do (unutmamak)"],
    answer: "Cevap: 1. drinking  |  2. to buy",
  },
  {
    email: "melis.korkmaz.eng@community.zigo.app", area: "5-8. Sınıf İngilizce", grade: "8-12. Sınıf", palette: "indigo",
    layout: "formula_sheet", badge: "İngilizce • Tenses",
    title: "Used to vs Be Used to Farkı",
    caption: "Sadece 'used to' geçmiş alışkanlıktır; başında am/is/are veya get varsa 'alışık olmak' anlamına gelir ve V-ing/isim alır!",
    formula: "used to + V1 (Eskiden yapardım) | be used to + V-ing (Alışığım)",
    why: "'I used to wake up late' (Eskiden geç uyanırdım). 'I am used to waking up early' (Erken uyanmaya alışığım).",
    trap: "'Did you use to...?' ve 'didn't use to' yapılarında sondaki '-d' harfi düşer!",
  },
  {
    email: "melis.korkmaz.eng@community.zigo.app", area: "5-8. Sınıf İngilizce", grade: "LGS & YDT", palette: "emerald",
    layout: "vs_matrix", badge: "İngilizce • Quantifiers",
    title: "Few / A Few ve Little / A Little Ayrımı",
    caption: "'A' harfi olunca olumlu ('az ama yeterli'), 'A' harfi olmayınca olumsuz ('neredeyse hiç yok') anlamı taşır!",
    leftLabel: "FEW / A FEW (Sayılabilen Çoğul)", rightLabel: "LITTLE / A LITTLE (Sayılamayan)",
    rows: [
      ["a few friends = birkaç arkadaş (yeterli)", "a little water = biraz su (yeterli)"],
      ["few friends = çok az arkadaş (yetersiz)", "little water = neredeyse hiç su yok"],
      ["many, several ile birlikte çoğul isim alır", "much ile birlikte tekil isim alır"],
    ],
  },

  // 12. hakan.uzun.de (3)
  {
    email: "hakan.uzun.de@community.zigo.app", area: "5-8. Sınıf Almanca", grade: "9-12. Sınıf", palette: "amber",
    layout: "worked_problem", badge: "Almanca • Trennbare Verben",
    title: "Ayrılabilen Fiillerde (aufstehen, anrufen) Cümle",
    caption: "an-, auf-, aus-, ein-, mit-, vor-, zurück- ön ekleriyle başlayan fiillerde çekimli kök 2. sırada kalır, ön ek cümle sonuna gider!",
    question: "'Der Unterricht fängt um 08:30 Uhr _____ .' (anfangen - başlamak)",
    steps: ["'anfangen' ayrılabilen fiildir: ön ek 'an', kök 'fangen'", "'Der Unterricht' (3. tekil) için kök çekimlenir: fängt", "Ön ek 'an' cümlenin en sonuna gönderilir"],
    answer: "Cevap: Der Unterricht fängt um 08:30 Uhr an.",
  },
  {
    email: "hakan.uzun.de@community.zigo.app", area: "5-8. Sınıf Almanca", grade: "9-12. Sınıf", palette: "rose",
    layout: "formula_sheet", badge: "Almanca • Saatler",
    title: "Almancada Resmi ve Günlük Saat Söyleme",
    caption: "Günlük dilde 'halb' (buçuk) bir sonraki saate göre söylenir: 08:30 = 'halb neun' (dokuzun yarısı)!",
    formula: "08:15 = Viertel nach acht  |  08:30 = halb neun",
    why: "Resmi saatte (tren, okul, haberler): 'acht Uhr dreißig'. Günlük konuşmada: 'vor' (kala), 'nach' (geçe) kullanılır.",
    trap: "'halb acht' 08:30 değil, 07:30 demektir! Her zaman bir saat geriden düşünün.",
  },
  {
    email: "hakan.uzun.de@community.zigo.app", area: "5-8. Sınıf Almanca", grade: "9-12. Sınıf", palette: "indigo",
    layout: "vs_matrix", badge: "Almanca • Soru Zamirleri",
    title: "Wer, Wen ve Wem Soru Kelimeleri",
    caption: "İngilizcedeki Who/Whom ayrımı Almancada üç farklı halde net biçimde kullanılır: Yalın, Belirtme ve Yönelme.",
    leftLabel: "WER (Kim) & WEN (Kimi)", rightLabel: "WEM (Kime)",
    rows: [
      ["Wer kommt heute? (Nominativ - Özne)", "Wem hilfst du? (Dativ - Kime yardım?)"],
      ["Wen siehst du? (Akkusativ - Kimi?)", "'helfen, danken, gefallen' Dativ ister"],
      ["Yanıtta: der / den değişimi görülür", "Yanıtta: dem / der / den (+n) kullanılır"],
    ],
  },

  // 13. esra.demirbas.ilkokul (3)
  {
    email: "esra.demirbas.ilkokul@community.zigo.app", area: "4. Sınıf Matematik", grade: "3-4. Sınıf", palette: "emerald",
    layout: "worked_problem", badge: "İlkokul • Zaman Ölçme",
    title: "Saat ve Dakika Çıkarma İşleminde Onluk Bozma",
    caption: "Saat çıkarma işleminde 1 saat bozulduğunda yan tarafa 100 değil, 60 dakika geçer! Çocuklara bunu analog saatle göstermek harikadır.",
    question: "Saat 14:15'te başlayan bir etüt 1 saat 40 dakika sürerse saat kaçta biter? (ve tersi: 14:15'ten 01:40 çıkaralım)",
    steps: ["15 dakikadan 40 dakika çıkmaz; 14 saatten 1 saat (60 dk) alınır", "Saat 13 olur, dakika ise 15 + 60 = 75 dakika olur", "75 - 40 = 35 dk ve 13 - 1 = 12 saat → 12:35"],
    answer: "Kural: 1 saat = 60 dakika olarak aktarılır!",
  },
  {
    email: "esra.demirbas.ilkokul@community.zigo.app", area: "1-4. Sınıf Türkçe", grade: "2-4. Sınıf", palette: "sky",
    layout: "formula_sheet", badge: "İlkokul • Yazım",
    title: "Özel İsimlere Gelen Ekleri Kesme ile Ayırma",
    caption: "Kişi, şehir, ülke ve kurum adlarına gelen çekim ekleri kesme işaretiyle (') ayrılır; ancak yapım ekleri (-lı, -li, -cı) ayrılmaz!",
    formula: "Ankara'ya (Ayrılır)  |  Ankaralı (Ayrılmaz!)",
    why: "Çoğul eki (-lar/-ler) de özel isimlerde kesme işaretiyle ayrılmaz: 'Ahmetler', 'Türkler'.",
    trap: "Kurum ve kuruluş adlarına (ör. 'Türkiye Büyük Millet Meclisine') gelen ekler kesme işaretiyle ayrılmaz!",
  },
  {
    email: "esra.demirbas.ilkokul@community.zigo.app", area: "2. Sınıf Matematik", grade: "1-4. Sınıf", palette: "amber",
    layout: "vs_matrix", badge: "İlkokul • Geometri",
    title: "Küp, Kare Prizma ve Dikdörtgen Prizma",
    caption: "Evdeki oyuncak kutuları ve zarlarla bu üç geometrik cismin yüzlerini saymak, çocukların uzamsal zekasını hızla geliştirir.",
    leftLabel: "KÜP (Zar Modeli)", rightLabel: "KARE & DİKDÖRTGEN PRİZMA",
    rows: [
      ["6 yüzünün tamamı eş karedir", "Kare Prizma: 2 yüzü kare, 4 yüzü dikdörtgen"],
      ["8 köşesi ve 12 eşit ayrıtı vardır", "Dikdörtgen Prizma: 6 yüzü de dikdörtgen"],
      ["Tüm ayrıt uzunlukları eşittir", "Hepsinde 6 yüz, 8 köşe, 12 ayrıt vardır"],
    ],
  },

  // 14. murat.yildirim.fen (3)
  {
    email: "murat.yildirim.fen@community.zigo.app", area: "LGS Fen Bilimleri", grade: "8. Sınıf", palette: "amber",
    layout: "worked_problem", badge: "LGS Fen • Elektrik",
    title: "Elektriklenme: Dokunma ile Yük Paylaşımı",
    caption: "İletken iki küre birbirine dokundurulduğunda toplam yükü yarıçaplarıyla doğru orantılı paylaşırlar; son işaretleri mutlaka aynı olur!",
    question: "Özdeş iki iletken küreden K'nin yükü +8q, L'nin yükü -2q ise birbirine dokundurulup ayrılınca son yükleri ne olur?",
    steps: ["Toplam yük hesaplanır: Q_toplam = (+8q) + (-2q) = +6q", "Küreler özdeş olduğu için toplam yük ikiye bölünür: +6q / 2", "Her iki kürenin son yükü +3q olur (işaretler aynıdır)"],
    answer: "Cevap: K = +3q, L = +3q",
  },
  {
    email: "murat.yildirim.fen@community.zigo.app", area: "LGS Fen Bilimleri", grade: "8. Sınıf", palette: "emerald",
    layout: "formula_sheet", badge: "LGS Fen • Madde ve Isı",
    title: "Özısı (c) ve Sıcaklık Artış Hızı",
    caption: "Özısısı küçük olan maddeler çabuk ısınır ve çabuk soğur (kara/kum); özısısı büyük olan maddeler ise geç ısınır ve geç soğur (su/deniz).",
    formula: "Q = m · c · ΔT  (Özısı ↓ → ΔT ↑)",
    why: "Yazın öğlen kumun çok sıcak, denizin ise serin olmasının sebebi suyun özısısının kumdan çok daha büyük olmasıdır.",
    trap: "Özısı madde miktarına (kütleye) bağlı değildir; aynı cins maddeler için ayırt edici bir özelliktir!",
  },
  {
    email: "murat.yildirim.fen@community.zigo.app", area: "LGS Fen Bilimleri", grade: "7-8. Sınıf", palette: "indigo",
    layout: "vs_matrix", badge: "LGS Fen • Periyodik Tablo",
    title: "Metaller, Ametaller ve Yarı Metaller",
    caption: "Periyodik tabloda sol taraf metaller, sağ taraf ametallerdir; 1. periyot 1A grubundaki Hidrojen (H) ise bir ametaldir!",
    leftLabel: "METALLER", rightLabel: "AMETALLER",
    rows: [
      ["Parlaktır, tel ve levha haline gelebilir", "Mattır, kırılgandır, işlenemez"],
      ["Isı ve elektriği çok iyi iletirler", "Grafit hariç elektriği iletmezler"],
      ["Oda sıcaklığında cıva hariç katıdırlar", "Katı, sıvı (Br) ve gaz halde bulunurlar"],
    ],
  },

  // 15. emre.yaman.kod (3)
  {
    email: "emre.yaman.kod@community.zigo.app", area: "5-8. Sınıf Teknoloji Tasarım", grade: "Ortaokul & Lise", palette: "indigo",
    layout: "worked_problem", badge: "Python • Koşullar",
    title: "İç İçe Koşullarda (if-elif-else) Sıra Hatası",
    caption: "Koşulları dar aralıktan geniş aralığa doğru yazmazsanız ilk sağlanan genel koşul çalışır ve alt satırlara hiç inilmez!",
    question: "Notu 92 olan öğrenciye 'if not >= 50: Geçti' ve 'elif not >= 85: Takdir' yazılırsa ekrana ne yazar?",
    steps: ["Bilgisayar koşulları yukarıdan aşağı sırayla kontrol eder", "92 >= 50 koşulu DOĞRU olduğu için hemen 'Geçti' bloğu çalışır", "elif not >= 85 satırı hiç kontrol edilmeden atlanır!"],
    answer: "Çözüm: Önce en yüksek şartı (if not >= 85) yazın!",
  },
  {
    email: "emre.yaman.kod@community.zigo.app", area: "5-8. Sınıf Teknoloji Tasarım", grade: "Lise & Kodlama", palette: "sky",
    layout: "formula_sheet", badge: "Web & API • HTTP Kodları",
    title: "Yazılım Geliştiricilerin Bilmesi Gereken HTTP Kodları",
    caption: "Bir web uygulaması geliştirirken ağ sekmesindeki durum kodunu okumak hatanın istemciden mi sunucudan mı geldiğini anında söyler.",
    formula: "2xx Başarılı | 4xx İstemci Hatası | 5xx Sunucu Hatası",
    why: "200 OK (Başarılı), 401 Unauthorized (Giriş yok), 403 Forbidden (Yetki yok), 404 Not Found (Bulunamadı), 500 Internal Error.",
    trap: "401 ile 403 sık karıştırılır: 401 'Kimsin bilmiyorum (giriş yap)', 403 'Kim olduğunu biliyorum ama yetkin yok' demektir!",
  },
  {
    email: "emre.yaman.kod@community.zigo.app", area: "5-8. Sınıf Teknoloji Tasarım", grade: "Lise & Kodlama", palette: "emerald",
    layout: "vs_matrix", badge: "Veri Tabanı • SQL vs NoSQL",
    title: "İlişkisel (SQL) vs Belge Tabanlı (NoSQL)",
    caption: "Sipariş, kullanıcı ve yetki gibi tutarlılık gerektiren sistemlerde SQL; esnek ve hızlı değişen yapılarda NoSQL tercih edilir.",
    leftLabel: "SQL (PostgreSQL, MySQL)", rightLabel: "NoSQL (MongoDB, Redis)",
    rows: [
      ["Sabit şema, tablolar ve satırlar", "Esnek şema, JSON belgeleri veya key-value"],
      ["JOIN ile güçlü ilişkisel sorgular", "Yatay ölçekleme ve yüksek okuma hızı"],
      ["ACID işlem güvenliği (Banka, SaaS)", "Önbellek, log ve gerçek zamanlı akışlar"],
    ],
  },

  // 16. deniz.aydin.pdr (3)
  {
    email: "deniz.aydin.pdr@community.zigo.app", area: "TYT Türkçe", grade: "LGS & YKS", palette: "violet",
    layout: "worked_problem", badge: "PDR • Hedef Belirleme",
    title: "SMART Hedef Yöntemi ile Çalışma Planı",
    caption: "'Bugün çok çalışacağım' belirsiz bir hedeftir; beynin başlamasını kolaylaştırmak için hedefi sayıya ve saate bağlayın.",
    question: "'Matematik çalışacağım' hedefini nasıl uygulanabilir bir günlük plana dönüştürürüz?",
    steps: ["Ölçülebilir yap: '25 dk odak + 20 Üslü Sayılar sorusu'", "Zaman sınırla: 'Saat 19:30 - 20:00 arası'", "Bitince tek cümlelik değerlendirme: 'Hangi soru tipinde takıldım?'"],
    answer: "Sonuç: Belirsizlik azalır, başlama direnci %80 düşer",
  },
  {
    email: "deniz.aydin.pdr@community.zigo.app", area: "LGS Türkçe", grade: "Tüm Sınıflar", palette: "sky",
    layout: "formula_sheet", badge: "PDR • Dikkat Sağlığı",
    title: "Ekran Yorgunluğunu Azaltan 20-20-20 Kuralı",
    caption: "Dijital ekrandan ders çalışan öğrencilerde göz ve zihin yorgunluğunu önlemenin en pratik yolu 20 dakikada bir uzağa bakmaktır.",
    formula: "20 Dakikada Bir → 20 Saniye → 6 Metre Uzağa Bak",
    why: "Yakın odak kaslarını gevşetir, baş ağrısını azaltır ve bir sonraki çalışma bloğuna dikkati tazeler.",
    trap: "Mola sırasında telefonda kısa video kaydırmak beyni dinlendirmez, aksine dopamin yorgunluğu yaratır!",
  },
  {
    email: "deniz.aydin.pdr@community.zigo.app", area: "TYT Türkçe", grade: "LGS & YKS", palette: "rose",
    layout: "vs_matrix", badge: "PDR • Sınav Kaygısı",
    title: "Yapıcı Heyecan vs Performansı Bozan Kaygı",
    caption: "Sınav öncesi hafif heyecan dikkati keskinleştirir ve doğaldır; sorun felaket senaryoları üretmeye başladığımızda başlar.",
    leftLabel: "Doğal Heyecan (Faydalı)", rightLabel: "Yıkıcı Kaygı (Yönetilmeli)",
    rows: [
      ["'Elimden gelenin en iyisini yapacağım'", "'Ya yapamazsam, her şey biter!'"],
      ["Soru köküne ve o ana odaklanır", "Sürekli sonuca ve başkalarının yorumuna takılır"],
      ["Nefes ve turlama ile kolayca dengelenir", "4-4-6 nefes tekniğiyle sakinleştirilmelidir"],
    ],
  },

  // 17. kerem.demirci.yks (3)
  {
    email: "kerem.demirci.yks@community.zigo.app", area: "TYT Matematik", grade: "YKS", palette: "indigo",
    layout: "worked_problem", badge: "YKS Koçluk • Deneme",
    title: "Haftalık Deneme Sayısı Ne Zaman Artırılmalı?",
    caption: "Konu eksiği çokken her gün genel deneme çözmek sadece aynı hataları tekrarlatır; doğru denge çok önemlidir.",
    question: "Konuların %70'ini bitirmiş bir YKS öğrencisi haftalık deneme takvimini nasıl kurmalı?",
    steps: ["Haftada 1 genel TYT denemesi (Cumartesi 10:15'te gerçek süreyle)", "Haftada 2-3 branş denemesi (Türkçe / Matematik / Fen)", "Deneme süresi kadar analiz süresi: her yanlışın konusu aynı gün kapatılır"],
    answer: "Altın Oran: 1 Saat Deneme = En Az 45 Dakika Analiz",
  },
  {
    email: "kerem.demirci.yks@community.zigo.app", area: "AYT Matematik", grade: "YKS", palette: "emerald",
    layout: "formula_sheet", badge: "YKS Koçluk • OBP",
    title: "OBP'nin Sıralamaya Etkisi ve Kırık OBP",
    caption: "Ortaöğretim Başarı Puanı (OBP) ham puana 0,12 katsayısı ile (en fazla +60 puan) eklenir; tercih yapıp yerleşenlerde ertesi yıl yarıya düşer.",
    formula: "OBP Katkısı = Diploma Notu × 0,6  (Max +60 Puan)",
    why: "Örneğin 85 diploma notu olan bir öğrenciye 51 puan eklenir. Aynı ham puanda OBP 10 binlerce kişilik fark yaratabilir.",
    trap: "Bir önceki yıl merkezi yerleştirmeyle bir programa yerleştiyseniz ertesi yıl OBP katsayısı 0,12 yerine 0,06 olarak uygulanır!",
  },
  {
    email: "kerem.demirci.yks@community.zigo.app", area: "TYT Matematik", grade: "YKS", palette: "amber",
    layout: "vs_matrix", badge: "YKS Koçluk • Kaynak Seçimi",
    title: "Tek Kaynaktan Tam Çözüm vs Çok Kaynak",
    caption: "Masada 6 yarım soru bankası biriktirmek yerine 2 kaliteli kaynağı bitirip yapamadığın soruları tekrar çözmek çok daha etkilidir.",
    leftLabel: "Verimli Kaynak Stratejisi", rightLabel: "Yaygın Kaynak Hatası",
    rows: [
      ["1 orta + 1 ileri seviye kitap bitirmek", "5 kitaptan sadece ilk 2 testi çözüp bırakmak"],
      ["Yapamadığın soruyu işaretleyip dönmek", "Sadece çözebildiğin kolay testleri taramak"],
      ["Son 5 yılın çıkmış ÖSYM sorularını analiz", "Sadece aşırı zor/kural dışı sorularla vakit kaybı"],
    ],
  },

  // 18. sinan.acar.kpss (3)
  {
    email: "sinan.acar.kpss@community.zigo.app", area: "TYT Tarih", grade: "KPSS", palette: "amber",
    layout: "worked_problem", badge: "KPSS • Güncel & Tarih",
    title: "KPSS'de Osmanlı Islahat Yüzyıllarını Ayırma",
    caption: "17. yüzyılda (Duraklama) yüzeysel ve baskıcı çözümler, 18. yüzyılda (Gerileme) ise ilk kez Batı etkisi görülür!",
    question: "Osmanlı'da ilk kez Batı tarzı askeri okulların açılması ve matbaanın kullanılması hangi yüzyıldadır?",
    steps: ["17. yy (IV. Murat, Tarhuncu, Köprülüler): Batı örneği YOK, Kanuni dönemi örnek alındı", "18. yy Lale Devri (1718-1730): İlk sivil matbaa (İbrahim Müteferrika) kuruldu", "18. yy devamı (I. Mahmut, III. Selim): Hendesehane ve Nizam-ı Cedid (Batı tarzı)"],
    answer: "Kural: İlk Batı etkisi 18. Yüzyılda (Lale Devri ile) başlar!",
  },
  {
    email: "sinan.acar.kpss@community.zigo.app", area: "TYT Matematik", grade: "KPSS", palette: "sky",
    layout: "formula_sheet", badge: "KPSS • İdare Hukuku",
    title: "Merkezden Yönetim ve Yerinden Yönetim Birimleri",
    caption: "KPSS Vatandaşlıkta İl Özel İdaresi, Belediye ve Köy yerel yönetim (mahalli idare) birimleridir; Valilik ise merkez taşra teşkilatıdır!",
    formula: "Taşra: İl (Vali) & İlçe (Kaymakam) | Yerel: Belediye, Köy, İl Özel",
    why: "Vali merkezi idareyi temsil eder ve yetki genişliğine sahiptir; belediye başkanı ise seçimle gelir ve yerinden yönetim organıdır.",
    trap: "Büyükşehir belediyesi bulunan 30 ilde İl Özel İdaresi ve Köy tüzel kişiliği kaldırılmıştır!",
  },
  {
    email: "sinan.acar.kpss@community.zigo.app", area: "TYT Coğrafya", grade: "KPSS", palette: "emerald",
    layout: "vs_matrix", badge: "KPSS • Tarım & Ekonomi",
    title: "İntansif (Modern) vs Ekstansif (İlkel) Tarım",
    caption: "Türkiye'de seracılık ve Akdeniz/Ege ovalarında İntansif tarım uygulanırken, kurak ve sulamasız alanlarda Ekstansif tarım görülür.",
    leftLabel: "İNTANSİF (Modern Tarım)", rightLabel: "EKSTANSİF (Geleneksel)",
    rows: [
      ["Sulama, gübreleme, kaliteli tohum vardır", "Doğal şartlara ve yağışa bağımlıdır"],
      ["Birim alandan alınan verim çok yüksektir", "Yıllara göre üretimde dalgalanma fazladır"],
      ["Nadasa gerek kalmaz, nöbetleşe ekim yapılır", "Toprak dinlendirmek için nadas yaygın"],
    ],
  },

  // 19. nihal.kaya.ozel (3)
  {
    email: "nihal.kaya.ozel@community.zigo.app", area: "1-4. Sınıf Türkçe", grade: "Özel Eğitim", palette: "emerald",
    layout: "worked_problem", badge: "Özel Eğitim • Okuma",
    title: "Akıcı Okuma İçin Eşli (Yankı) Okuma Yöntemi",
    caption: "Okuma hızı düşük olan öğrencilerde tek başına sesli okuma kaygısı yerine yetişkinle eş zamanlı/yankılı okuma özgüveni hızla artırır.",
    question: "Heceleyerek okuyan bir öğrenciye evde günde 10 dakikada nasıl akıcı okuma desteği verilir?",
    steps: ["1. Tur: Yetişkin paragrafı doğal hızda ve vurgulu okur, çocuk parmağıyla takip eder", "2. Tur: Aynı cümleyi çocuk ve yetişkin birlikte (koro halinde) okur", "3. Tur: Çocuk aynı kısa metni tek başına okur ve hızındaki artışı kendi görür"],
    answer: "Etki: Hata kaygısı azalır, okuma akıcılığı ve anlama yükselir",
  },
  {
    email: "nihal.kaya.ozel@community.zigo.app", area: "1-4. Sınıf Hayat Bilgisi", grade: "Özel Eğitim", palette: "indigo",
    layout: "formula_sheet", badge: "Özel Eğitim • Davranış",
    title: "Premack İlkesi (Büyükanne Kuralı) ile Motivasyon",
    caption: "Önce yapılması gereken çalışma adımını tamamlayıp hemen ardından çocuğun sevdiği bir etkinliğe geçmek sürdürülebilir düzen kurar.",
    formula: "'Önce 10 dk Okuma → Sonra 15 dk Serbest Oyun'",
    why: "Tehdit veya ceza yerine öngörülebilir ve olumlu bir sonraki adım koymak çocuğun iş birliğini güçlendirir.",
    trap: "Ödül olarak verilen etkinliği görevin önüne koymak ('Şimdi oyna, sonra çalışırsın') başlama motivasyonunu düşürür!",
  },
  {
    email: "nihal.kaya.ozel@community.zigo.app", area: "1. Sınıf Matematik", grade: "Özel Eğitim", palette: "amber",
    layout: "vs_matrix", badge: "Özel Eğitim • BEP",
    title: "Bireyselleştirilmiş Eğitim Planı (BEP) İlkeleri",
    caption: "Her öğrencinin güçlü ve desteklenmesi gereken alanları farklıdır; hedefler çocuğun mevcut performansına göre adım adım belirlenir.",
    leftLabel: "Etkili BEP Uygulaması", rightLabel: "Kaçınılacak Yaklaşımlar",
    rows: [
      ["Mevcut düzeyi ölçüp bir üst adımı koymak", "Sınıf seviyesini doğrudan dayatmak"],
      ["Küçük, somut ve gözlemlenebilir hedefler", "Genel ve belirsiz beklentiler yazmak"],
      ["Veli, öğretmen ve uzman eşgüdümü", "Süreçten aileyi habersiz bırakmak"],
    ],
  },

  // 20. dilara.san.muzik (3)
  {
    email: "dilara.san.muzik@community.zigo.app", area: "1-4. Sınıf Müzik", grade: "Ortaokul & Lise", palette: "rose",
    layout: "worked_problem", badge: "Müzik • Aralıklar",
    title: "Tam ve Yarım Ses Aralıkları (Do Majör Dizisi)",
    caption: "Piyano tuşlarını düşündüğünüzde Mi-Fa ve Si-Do arasında siyah tuş yoktur; yani bu iki aralık doğal yarım sestir!",
    question: "Do Majör dizisinde hangi ardışık notalar arası yarım (½) ses, hangileri tam (1) sestir?",
    steps: ["Do-Re (1), Re-Mi (1), Mi-Fa (½)", "Fa-Sol (1), Sol-La (1), La-Si (1), Si-Do (½)", "Kural: Tüm Majör dizilerin kalıbı T - T - Y - T - T - T - Y'dir"],
    answer: "Doğal Yarım Sesler: Mi-Fa ve Si-Do",
  },
  {
    email: "dilara.san.muzik@community.zigo.app", area: "1-4. Sınıf Müzik", grade: "Tüm Sınıflar", palette: "sky",
    layout: "formula_sheet", badge: "Müzik • Ritim",
    title: "Noktalı Nota Kuralı (Uzatma Noktası)",
    caption: "Bir notanın sağına konan nokta, o notanın kendi değerinin yarısı kadar daha uzamasını sağlar!",
    formula: "Noktalı Nota = Kendi Süresi + (Kendi Süresi / 2)",
    why: "Örnek: 2 vuruşluk ikilik notanın yanına nokta konursa 2 + 1 = 3 vuruş olur (3/4'lük ölçüleri tek notayla doldurur).",
    trap: "Notanın ALTINA veya ÜSTÜNE konan nokta süreyi uzatmaz; o staccato (kesik ve kısa çalma) işaretidir!",
  },
  {
    email: "dilara.san.muzik@community.zigo.app", area: "1-4. Sınıf Müzik", grade: "Ortaokul & Lise", palette: "violet",
    layout: "vs_matrix", badge: "Müzik • Çalgılar",
    title: "Orkestra Çalgı Aileleri: Yaylı vs Üflemeli",
    caption: "Senfoni orkestrasında çalgılar ses üretim biçimine göre Yaylılar, Tahta Üflemeliler, Bakır Üflemeliler ve Vurmalılar olarak ayrılır.",
    leftLabel: "YAYLI ÇALGILAR", rightLabel: "ÜFLEMELİ ÇALGILAR",
    rows: [
      ["Keman, Viyola, Viyolonsel (Çello), Kontrbas", "Tahta: Flüt, Obua, Klarnet, Fagot"],
      ["Tizden pese: Keman → Viyola → Çello → Kontrbas", "Bakır: Korno, Trompet, Trombon, Tuba"],
      ["Yay (arşe) ile veya parmakla (pizzicato) çalınır", "Nefes ve ağızlık (kamış/metal) ile ses üretir"],
    ],
  },
];

async function main() {
  loadEnv();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  }

  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const [{ data: users, error: uErr }, { data: areas, error: aErr }] = await Promise.all([
    supabase
      .from("users")
      .select("id, email, full_name")
      .in("email", [...new Set(QUALITY_POSTS_V5.map((p) => p.email))]),
    supabase.from("education_areas").select("id, area_name"),
  ]);

  if (uErr) throw uErr;
  if (aErr) throw aErr;

  const userMap = new Map((users ?? []).map((u) => [u.email, u]));
  const areaList = areas ?? [];
  const defaultAreaId = areaList[0]?.id ?? 27;

  const resolveAreaId = (hint) => {
    const exact = areaList.find((a) => a.area_name.toLowerCase() === hint.toLowerCase());
    if (exact) return exact.id;
    const partial = areaList.find((a) =>
      a.area_name.toLowerCase().includes(hint.toLowerCase().split(" ").slice(-1)[0]),
    );
    return partial?.id ?? defaultAreaId;
  };

  let created = 0;
  let skipped = 0;
  const now = Date.now();

  for (let i = 0; i < QUALITY_POSTS_V5.length; i += 1) {
    const item = QUALITY_POSTS_V5[i];
    const user = userMap.get(item.email);
    if (!user) {
      console.warn("User not found:", item.email);
      continue;
    }

    const { data: existing } = await supabase
      .from("social_posts")
      .select("id")
      .eq("author_id", user.id)
      .eq("title", item.title)
      .maybeSingle();

    if (existing) {
      skipped += 1;
      continue;
    }

    const webpBuffer = await renderQualityWebp(item, user.full_name || "Branş Öğretmeni");
    const storagePath = `community/teacher-pack-5/${String(i + 1).padStart(3, "0")}-${slugify(item.title)}.webp`;
    const { error: upErr } = await supabase.storage
      .from("social-media")
      .upload(storagePath, webpBuffer, {
        contentType: "image/webp",
        upsert: true,
      });

    if (upErr) throw upErr;

    const { data: pubData } = supabase.storage.from("social-media").getPublicUrl(storagePath);
    const h = hashString(`${user.id}-${item.title}`);
    const tier = h % 100;
    const likes = tier < 55 ? 32 + (h % 66) : tier < 85 ? 98 + (h % 92) : 190 + (h % 135);
    const saves = Math.max(9, Math.round(likes * (0.35 + ((h % 23) / 100))));
    const shares = Math.max(2, Math.round(likes * (0.11 + (((h >> 4) % 13) / 100))));
    const comments = tier < 15 ? 0 : 1 + (h % 5);
    const createdAt = new Date(now - (i + 1) * 4 * 60 * 1000).toISOString();

    const { error: insErr } = await supabase.from("social_posts").insert({
      author_id: user.id,
      area_id: resolveAreaId(item.area),
      title: item.title,
      caption: item.caption,
      media_url: pubData.publicUrl,
      media_type: "image",
      is_reel: false,
      is_discoverable: true,
      followers_only: false,
      target_audience: "all",
      target_grade: item.grade,
      likes_count: likes,
      saves_count: saves,
      shares_count: shares,
      comments_count: comments,
      created_at: createdAt,
    });

    if (insErr) {
      console.error(`Insert failed for "${item.title}":`, insErr.message);
      continue;
    }

    created += 1;
    if (created % 20 === 0) {
      console.log(`Progress: ${created}/${QUALITY_POSTS_V5.length} quality v5 posts created...`);
    }
  }

  console.log(JSON.stringify({ totalTarget: QUALITY_POSTS_V5.length, created, skipped }));
}

main().catch((err) => {
  console.error("Failed:", err);
  process.exit(1);
});
