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
    // formula_sheet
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
      <text x="115" y="990" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="800" fill="${pal.accent}">${escapeXml(authorName)} ✓</text>
      <text x="965" y="990" text-anchor="end" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="#cbd5e1">Zigo Doğrulanmış Ders Notu</text>
    </svg>
  `;

  return sharp(Buffer.from(svg)).webp({ quality: 89 }).toBuffer();
}

const QUALITY_POSTS_V4 = [
  // 1. elif.karahan.mat (3)
  {
    email: "elif.karahan.mat@community.zigo.app", area: "TYT Matematik", grade: "YKS", palette: "indigo",
    layout: "worked_problem", badge: "TYT Matematik • Problemler",
    title: "Yüzde Kar-Zarar: Etiket Üzerinden İndirim",
    caption: "Öğrencilerin %60'ı indirimi maliyet üzerinden hesaplayarak tuzağa düşüyor. Etikete 100x verip adımları ayırırsanız 20 saniyede neti alırsınız.",
    question: "Bir mağaza %40 kârla belirlediği etiket fiyatı üzerinden %20 indirim yaparsa gerçek kâr oranı yüzde kaç olur?",
    steps: ["Maliyete 100 TL diyelim → %40 kârlı etiket: 140 TL", "Etiket üzerinden %20 indirim: 140 × 0,20 = 28 TL düşer", "Yeni satış fiyatı: 140 - 28 = 112 TL (Maliyet 100 TL idi)"],
    answer: "Cevap: %12 Kâr",
  },
  {
    email: "elif.karahan.mat@community.zigo.app", area: "AYT Matematik", grade: "11-12. Sınıf", palette: "violet",
    layout: "formula_sheet", badge: "AYT Matematik • Fonksiyonlar",
    title: "Tek ve Çift Fonksiyonların Grafik Özeti",
    caption: "Polinom şeklindeki fonksiyonlarda yalnızca tek dereceli veya çift dereceli terimlere bakmak yeterlidir; sabit terimin x⁰ (çift) olduğunu unutmayın!",
    formula: "Tek: f(-x) = -f(x)  |  Çift: f(-x) = f(x)",
    why: "Tek fonksiyonlar orijine göre, çift fonksiyonlar y-eksenine göre simetriktir. Polinomda sabit terim varsa x⁰ nedeniyle çift terim sayılır.",
    trap: "f(x) = x³ + 2 fonksiyonu tek değildir! Sabit terim (+2) tek fonksiyon şartını bozar; bu fonksiyon ne tek ne çifttir.",
  },
  {
    email: "elif.karahan.mat@community.zigo.app", area: "TYT Matematik", grade: "9-12. Sınıf", palette: "sky",
    layout: "vs_matrix", badge: "TYT Matematik • Sayılar",
    title: "EBOB mu EKOK mu? Problem Ayrımı",
    caption: "Problemde büyükten küçüğe mi gidiliyor yoksa küçük parçalardan büyük bir bütün mü kuruluyor? Bu tek soru EBOB/EKOK ayrımını bitirir.",
    leftLabel: "EBOB (Büyük → Küçük)", rightLabel: "EKOK (Küçük → Büyük)",
    rows: [
      ["Bidonları küçük şişelere boşaltma", "Nöbetlerin aynı güne denk gelmesi"],
      ["Tarla çevresine eşit aralıkla ağaç", "Dikdörtgenlerden kare oluşturma"],
      ["Sonuç sayılardan küçük/eşittir", "Sonuç sayılardan büyük/eşittir"],
    ],
  },

  // 2. caner.ozkan.fizik (3)
  {
    email: "caner.ozkan.fizik@community.zigo.app", area: "TYT Fizik", grade: "9-12. Sınıf", palette: "sky",
    layout: "worked_problem", badge: "TYT Fizik • Elektrik",
    title: "Lambaların Parlaklığı: Seri ve Paralel Bağlama",
    caption: "Lamba parlaklığı akımla değil, harcanan elektriksel güç (P = V²/R) ile doğru orantılıdır. Özdeş lambalarda potansiyel farkı paylaştırmak en hızlı yoldur.",
    question: "Özdeş 3 lambadan ikisi paralel, üçüncüsü bunlara seri bağlanıp V gerilimine takılırsa parlaklık oranı nasıl olur?",
    steps: ["Paralel kolun eşdeğer direnci R/2, seri lambanın direnci R'dir", "V gerilimi 1:2 oranında bölünür → Paralellere V/3, seriye 2V/3 düşer", "Güç P = V²/R olduğundan seri lamba en parlak, paraleller eşit yanar"],
    answer: "Cevap: Seri lamba, paralellerin 4 katı parlak yanar",
  },
  {
    email: "caner.ozkan.fizik@community.zigo.app", area: "AYT Fizik", grade: "11-12. Sınıf", palette: "indigo",
    layout: "formula_sheet", badge: "AYT Fizik • Atışlar",
    title: "Serbest Düşmede Galileo'nun 5-15-25 Kuralı",
    caption: "Hava sürtünmesi önemsizse g = 10 m/s² iken her saniye düşülen mesafeyi 5-15-25-35 şeklinde sayarak formülsüz çözüm yapabilirsiniz.",
    formula: "h = ½·g·t²  →  t=1,2,3 sn: 5m, 15m, 25m",
    why: "İlk hızı sıfır olan cisim 1. saniyede 5 m, 2. saniyede 15 m, 3. saniyede 25 m yol alır. Toplam yükseklik 45 m olur.",
    trap: "Cisim ilk hızla (V₀ > 0) atıldıysa 5-15-25 kuralı doğrudan uygulanmaz; V₀·t terimi mutlaka eklenmelidir.",
  },
  {
    email: "caner.ozkan.fizik@community.zigo.app", area: "TYT Fizik", grade: "9-12. Sınıf", palette: "amber",
    layout: "vs_matrix", badge: "TYT Fizik • Isı ve Sıcaklık",
    title: "Isı ve Sıcaklık Kavram Yanılgıları",
    caption: "ÖSYM'nin TYT'de en sık sorduğu kavramsal tuzak: 'Bir maddenin ısısı vardır' ifadesi fiziksel olarak her zaman yanlıştır!",
    leftLabel: "ISI (Q)", rightLabel: "SICAKLIK (T)",
    rows: [
      ["Aktarılan enerjidir, depolanmaz", "Ortalama kinetik enerji göstergesidir"],
      ["Kalorimetre kabı ile ölçülür", "Termometre ile ölçülür"],
      ["Birimi Joule veya Kalori'dir", "SI birimi Kelvin (K)'dir"],
    ],
  },

  // 3. burak.ertas.kimya (3)
  {
    email: "burak.ertas.kimya@community.zigo.app", area: "AYT Kimya", grade: "11-12. Sınıf", palette: "emerald",
    layout: "worked_problem", badge: "AYT Kimya • Asit-Baz",
    title: "pH Hesaplama: Kuvvetli Asit Seyreltme",
    caption: "Bir çözeltiye su eklendiğinde mol sayısı değişmez (M₁·V₁ = M₂·V₂). Hacim 10 katına çıkınca pH kuvvetli asitte 1 birim artar!",
    question: "25°C'de pH = 2 olan 100 mL HCl çözeltisine saf su eklenerek hacim 1000 mL yapılırsa yeni pH kaç olur?",
    steps: ["pH = 2 ise başlangıç derişimi [H⁺] = 10⁻² M'dır", "M₁·V₁ = M₂·V₂ → 10⁻² × 100 = M₂ × 1000", "Yeni derişim [H⁺] = 10⁻³ M → pH = -log(10⁻³) = 3"],
    answer: "Cevap: Yeni pH = 3",
  },
  {
    email: "burak.ertas.kimya@community.zigo.app", area: "AYT Kimya", grade: "11-12. Sınıf", palette: "sky",
    layout: "formula_sheet", badge: "AYT Kimya • Gazlar",
    title: "İdeal Gaz Yasası ve Kinetik Teori",
    caption: "Aynı sıcaklıkta tüm ideal gazların ortalama kinetik enerjileri eşittir; ancak yayılma hızları mol kütlelerinin kareköküyle ters orantılıdır.",
    formula: "P·V = n·R·T  |  v₁ / v₂ = √(M₂ / M₁)",
    why: "Hafif gazlar (H₂, He) ağır gazlara (SO₂, CO₂) göre çok daha hızlı yayılır (Graham Difüzyon Yasası).",
    trap: "Hız oranında mol kütleleri ters yazılır! Ayrıca sıcaklık Celsius (°C) değil daima Kelvin (K = °C + 273) alınmalıdır.",
  },
  {
    email: "burak.ertas.kimya@community.zigo.app", area: "TYT Kimya", grade: "9-12. Sınıf", palette: "amber",
    layout: "vs_matrix", badge: "TYT Kimya • Türler Arası Etkileşim",
    title: "Güçlü ve Zayıf Etkileşimleri Ayırma",
    caption: "İyonik ve kovalent bağlar molekül içi güçlü etkileşimlerken, hidrojen bağı ve Van der Waals molekülleri bir arada tutan zayıf etkileşimlerdir.",
    leftLabel: "Güçlü (Kimyasal Bağ)", rightLabel: "Zayıf (Fiziksel Bağ)",
    rows: [
      ["İyonik, Kovalent, Metalik bağ", "Hidrojen bağı, Dipol-dipol, London"],
      ["Kırılması kimyasal değişimdir", "Hal değişiminde (erime/kaynama) kırılır"],
      ["Bağ enerjisi genellikle > 40 kJ/mol", "Bağ enerjisi genellikle < 40 kJ/mol"],
    ],
  },

  // 4. selin.tunc.bio (3)
  {
    email: "selin.tunc.bio@community.zigo.app", area: "AYT Biyoloji", grade: "11-12. Sınıf", palette: "emerald",
    layout: "worked_problem", badge: "AYT Biyoloji • Genetik",
    title: "mRNA Kodonundan Amino Asit Sayısı Bulma",
    caption: "Stop kodonları (UAA, UAG, UGA) amino asit şifrelemez! Protein sentezi sorularında son kodonu çıkarmayı unutmayın.",
    question: "300 nükleotitlik bir mRNA zincirinden (1 stop kodonu dahil) en fazla kaç amino asitlik polipeptit sentezlenir?",
    steps: ["Her kodon 3 nükleotitten oluşur: 300 / 3 = 100 kodon", "Son kodon durdurucu (stop) kodondur ve amino asit getirmez", "Amino asit şifreleyen kodon sayısı: 100 - 1 = 99"],
    answer: "Cevap: 99 Amino Asit (98 Peptit Bağı)",
  },
  {
    email: "selin.tunc.bio@community.zigo.app", area: "TYT Biyoloji", grade: "9-12. Sınıf", palette: "rose",
    layout: "formula_sheet", badge: "TYT Biyoloji • Ekoloji",
    title: "Besin Piramidinde Enerji Aktarımı ve Biyolojik Birikim",
    caption: "Üreticiden son tüketiciye gidildikçe aktarılan enerji %10 kuralıyla azalır, ancak dokulardaki zehirli madde (biyolojik birikim) artar!",
    formula: "Yukarı Çıktıkça: Enerji ↓ (%10) | Zehir Birikimi ↑",
    why: "Üretici → 1. Tüketici → 2. Tüketici basamaklarında biyokütle ve birey sayısı genellikle azalır; canlı vücut büyüklüğü genellikle artar.",
    trap: "Biyolojik birikim en az üreticide, en fazla ise besin zincirinin en tepesindeki son tüketicidedir!",
  },
  {
    email: "selin.tunc.bio@community.zigo.app", area: "AYT Biyoloji", grade: "12. Sınıf", palette: "violet",
    layout: "vs_matrix", badge: "AYT Biyoloji • Solunum",
    title: "Oksijenli Solunum vs Fermantasyon",
    caption: "Her iki olayın da ortak başlangıç evresi sitoplazmada gerçekleşen Glikoliz'dir ve her ikisinde de substrat düzeyinde fosforilasyon vardır.",
    leftLabel: "Oksijenli Solunum", rightLabel: "Laktik / Etil Alkol Ferm.",
    rows: [
      ["Sitoplazma + Mitokondride olur", "Tamamı sitoplazmada gerçekleşir"],
      ["ETS vardır, O2 son elektron alıcıdır", "ETS yoktur, pirüvat son alıcıdır"],
      ["Yaklaşık 30-32 net ATP üretilir", "Net 2 ATP üretilir (Glikolizden)"],
    ],
  },

  // 5. zeynep.aksoy.tr (3)
  {
    email: "zeynep.aksoy.tr@community.zigo.app", area: "TYT Türkçe", grade: "8-12. Sınıf", palette: "rose",
    layout: "worked_problem", badge: "TYT Türkçe • Yazım Kuralları",
    title: "Birleşik Fiillerin Yazımı: Ses Olayı Kuralı",
    caption: "Etmek, eylemek, olmak yardımcı fiilleriyle kurulan birleşik sözcüklerde ses düşmesi veya türemesi varsa bitişik, yoksa ayrı yazılır!",
    question: "Aşağıdaki birleşik fiillerden hangisinin yazımı yanlıştır: 'hissetmek', 'terketmek', 'affetmek', 'kaybolmak'?",
    steps: ["his + etmek → 's' türemesi olduğu için bitişik: hissetmek (Doğru)", "kayıp + olmak → 'ı' düşüp p→b olduğu için bitişik: kaybolmak (Doğru)", "terk + etmek → ses düşmesi veya türemesi YOK, ayrı yazılmalı!"],
    answer: "Yanlış: 'terketmek' → Doğrusu: 'terk etmek'",
  },
  {
    email: "zeynep.aksoy.tr@community.zigo.app", area: "TYT Türkçe", grade: "8-12. Sınıf", palette: "indigo",
    layout: "formula_sheet", badge: "TYT Türkçe • Ekler",
    title: "'-ki' Bağlacı mı, İlgi/Sıfat Yapan '-ki' mi?",
    caption: "Sözcüğün sonuna '-ler / -lar' çokluk ekini getirin: anlamlı oluyorsa bitişik (ek), anlamsız oluyorsa ayrı (bağlaç) yazılır!",
    formula: "Sözcük + ki + ler → Anlamlıysa BİTİŞİK!",
    why: "Örnek: 'Evdeki(ler)' anlamlı → bitişik. 'Duydum ki(ler)' anlamsız → ayrı ('Duydum ki').",
    trap: "SOMBaHÇeMi (Sanki, Oysaki, Mademki, Belki, Halbuki, Çünkü, Eğerki/Meğerki, İllaki) kalıplaşmış bitişik bağlaçlardır!",
  },
  {
    email: "zeynep.aksoy.tr@community.zigo.app", area: "TYT Türkçe", grade: "8-12. Sınıf", palette: "emerald",
    layout: "vs_matrix", badge: "TYT Türkçe • Ses Bilgisi",
    title: "Ünlü Düşmesi ve Ünlü Daralması Farkı",
    caption: "Ünlü daralması sadece -a / -e ile biten fiillere '-yor' eki geldiğinde (ve demek/yemek fiillerinde) gerçekleşir!",
    leftLabel: "Ünlü Düşmesi", rightLabel: "Ünlü Daralması",
    rows: [
      ["İkinci hecedeki dar ünlü düşer", "Geniş ünlü (a, e) daralır (ı, i, u, ü)"],
      ["burun+u → burnu, oyun+a → oyna", "bekle+yor → bekliyor, anla+yor → anlıyor"],
      ["Hem isim hem fiilde görülür", "Yalnızca fiillerde görülür"],
    ],
  },

  // 6. tolga.avci.geo (3)
  {
    email: "tolga.avci.geo@community.zigo.app", area: "TYT Geometri", grade: "9-12. Sınıf", palette: "indigo",
    layout: "worked_problem", badge: "Geometri • Üçgende Alan",
    title: "Taban Oranı ile Alan Parçalama",
    caption: "Tepe noktası ortak olan üçgenlerin alanları oranı, doğrudan tabanları oranına eşittir. Bu pratik kural birçok soruyu 10 saniyede çözer.",
    question: "ABC üçgeninde D noktası [BC] üzerinde ve |BD| = 2·|DC| dir. Alan(ADC) = 18 cm² ise Alan(ABC) kaç cm² dir?",
    steps: ["Tepe noktaları A olan ABD ve ADC üçgenlerinin yükseklikleri eşittir", "|DC| = k dersek |BD| = 2k olur; Alan(ADC) = S = 18 cm²", "Alan(ABD) = 2S = 36 cm² → Alan(ABC) = 36 + 18"],
    answer: "Cevap: Alan(ABC) = 54 cm²",
  },
  {
    email: "tolga.avci.geo@community.zigo.app", area: "TYT Geometri", grade: "10-12. Sınıf", palette: "sky",
    layout: "formula_sheet", badge: "Geometri • Dik Üçgen",
    title: "30°-60°-90° ve 45°-45°-90° Özel Üçgenleri",
    caption: "Geometri sorularının yarısında kenarlar özel açılarla gizlenir; sin/cos hesaplamak yerine oranları doğrudan yerleştirin.",
    formula: "30-60-90: a, a√3, 2a  |  45-45-90: a, a, a√2",
    why: "30° karşısı hipotenüsün yarısıdır; 60° karşısı ise 30° karşısının √3 katıdır. 45-45-90 ikizkenar dik üçgendir.",
    trap: "15°-75°-90° üçgeninde hipotenüse ait yükseklik h ise hipotenüs 4h olur (h - 4h kuralı)!",
  },
  {
    email: "tolga.avci.geo@community.zigo.app", area: "AYT Geometri", grade: "11-12. Sınıf", palette: "violet",
    layout: "vs_matrix", badge: "Geometri • Dörtgenler",
    title: "Eşkenar Dörtgen vs Deltoid Özellikleri",
    caption: "Her ikisinde de köşegenler dik kesişir ancak eşkenar dörtgende tüm kenarlar eşit, deltoidde ise yalnızca ikişer komşu kenar eşittir.",
    leftLabel: "Eşkenar Dörtgen", rightLabel: "Deltoid",
    rows: [
      ["4 kenar uzunluğu da birbirine eşittir", "İki ikizkenar üçgenin tabandan birleşimidir"],
      ["Köşegenler birbirini ortalar ve diktir", "Sadece bir köşegen diğerini ortalar"],
      ["Alan = (e · f) / 2 = Taban × Yükseklik", "Alan = (e · f) / 2 (köşegenler çarpımı/2)"],
    ],
  },

  // 7. ayse.kilic.edeb (3)
  {
    email: "ayse.kilic.edeb@community.zigo.app", area: "AYT Edebiyat", grade: "11-12. Sınıf", palette: "rose",
    layout: "worked_problem", badge: "AYT Edebiyat • Şiir Bilgisi",
    title: "Redif ve Kafiye (Uyak) Bulma Tekniği",
    caption: "Önce dize sonlarındaki aynı görevli ekleri ve aynı anlamlı sözcükleri (Redif) ayırın; geriye kalan kök ses benzerliği Kafiye'dir.",
    question: "'Giderim yolum yaya / Bakarlar doğan aya' dizelerinde redif ve kafiye nedir?",
    steps: ["Kökler: 'yay' (isim değil: yaya = yürüyerek) ve 'ay' + '-a' (yönelme)", "Ek görevleri aynı olmadığı için burada redif YOKTUR", "Ortak sesler: '-aya' (3 ses benzerliği → Zengin Kafiye)"],
    answer: "Cevap: Redif yok, '-aya' Zengin Kafiye",
  },
  {
    email: "ayse.kilic.edeb@community.zigo.app", area: "AYT Edebiyat", grade: "12. Sınıf", palette: "amber",
    layout: "formula_sheet", badge: "AYT Edebiyat • Divan Şiiri",
    title: "Gazel ve Kaside Türlerinin Yapısal Özellikleri",
    caption: "Divan şiirinde beyit sayısı, mahlas beyti ve konu akışı soruları her yıl AYT'de banko gelir.",
    formula: "Gazel: 5-15 Beyit  |  Kaside: 33-99 Beyit",
    why: "Uyak düzeni her ikisinde de aa / ba / ca şeklindedir. İlk beyte Matla, son beyte Makta, şairin adının geçtiği beyte Mahlas/Taç beyit denir.",
    trap: "Kasidede şairin kendini övdüğü bölüme Fahriye, övülen kişiye yazılan bölüme ise Methiye denir!",
  },
  {
    email: "ayse.kilic.edeb@community.zigo.app", area: "AYT Edebiyat", grade: "12. Sınıf", palette: "indigo",
    layout: "vs_matrix", badge: "AYT Edebiyat • Roman Akımları",
    title: "Romantizm ve Realizm Roman Farkları",
    caption: "Tanzimat'ın ilk romanlarında Romantizm (tesadüfler, yazar müdahalesi), Servetifünun'da ise Realizm (gözlem, nesnellik) baskındır.",
    leftLabel: "Romantizm", rightLabel: "Realizm",
    rows: [
      ["Duygu, hayal ve tesadüfler ön plandadır", "Gerçekçi gözlem ve neden-sonuç esastır"],
      ["Yazar olay akışını kesip öğüt verir", "Yazar kişiliğini gizler, tarafsızdır"],
      ["Namık Kemal (İntibah), Ahmet Mithat", "Halit Ziya (Mai ve Siyah), Recaizade"],
    ],
  },

  // 8. serkan.polat.tarih (3)
  {
    email: "serkan.polat.tarih@community.zigo.app", area: "AYT Tarih", grade: "11-12. Sınıf", palette: "amber",
    layout: "worked_problem", badge: "Tarih • Kurtuluş Savaşı",
    title: "Sakarya Savaşı ve Büyük Taarruz Arasındaki Süreç",
    caption: "Sakarya Savaşı ile 1683 II. Viyana Kuşatması'ndan beri süren geri çekilme sona ermiş, Büyük Taarruz ile kesin zafer kazanılmıştır.",
    question: "Aşağıdaki antlaşmalardan hangisi Sakarya Zaferi'nin diplomatik sonuçlarından biridir?",
    steps: ["Sakarya Savaşı (Ağustos-Eylül 1921) savunma savaşlarının sonudur", "Kafkas Cumhuriyetleriyle Kars Antlaşması imzalanıp Doğu sınırı kesinleşti", "Fransa ile Ankara Antlaşması imzalanarak Güney cephesi kapandı"],
    answer: "Cevap: 1921 Kars ve Ankara Antlaşmaları",
  },
  {
    email: "serkan.polat.tarih@community.zigo.app", area: "TYT Tarih", grade: "10-12. Sınıf", palette: "emerald",
    layout: "formula_sheet", badge: "TYT Tarih • Osmanlı Kültür",
    title: "Divan-ı Hümayun Üyeleri ve Görevleri",
    caption: "Osmanlı merkez yönetiminde Seyfiye (yönetim/asker), İlmiye (din/hukuk/eğitim) ve Kalemiye (bürokrasi/maliye) sınıfları ayrımı çok sorulur.",
    formula: "Seyfiye (Kılıç) | İlmiye (Hukuk-Din) | Kalemiye (Yazı)",
    why: "Sadrazam ve Yeniçeri Ağası Seyfiye; Şeyhülislam ve Kazasker İlmiye; Nişancı ve Defterdar ise Kalemiye sınıfının başındadır.",
    trap: "Kadı ve müderris atamalarını Şeyhülislam değil, Kazasker yapar!",
  },
  {
    email: "serkan.polat.tarih@community.zigo.app", area: "LGS İnkılap Tarihi", grade: "8-12. Sınıf", palette: "rose",
    layout: "vs_matrix", badge: "İnkılap Tarihi • Antlaşmalar",
    title: "Sevr Antlaşması vs Lozan Barış Antlaşması",
    caption: "Sevr Osmanlı Mebusan Meclisi'nden geçmediği için hukuken ölü doğmuş bir taslaktır; Lozan ise Türkiye'nin tam bağımsızlık belgesidir.",
    leftLabel: "Sevr (10 Ağustos 1920)", rightLabel: "Lozan (24 Temmuz 1923)",
    rows: [
      ["Kapitülasyonlar genişletilerek sürdü", "Kapitülasyonlar tamamen kaldırıldı"],
      ["Düyun-u Umumiye devam etti", "Osmanlı borçları paylaşılarak ödendi"],
      ["TBMM tarafından kesinlikle reddedildi", "Yeni Türk Devleti resmen tanındı"],
    ],
  },

  // 9. gamze.ozturk.cog (3)
  {
    email: "gamze.ozturk.cog@community.zigo.app", area: "TYT Coğrafya", grade: "9-12. Sınıf", palette: "sky",
    layout: "worked_problem", badge: "TYT Coğrafya • Yerel Saat",
    title: "Boylam Farkından Yerel Saat Hesaplama",
    caption: "Dünya batıdan doğuya döndüğü için doğudaki bir merkezin yerel saati her zaman daha ileridir. Her 1° boylam farkı 4 dakikadır.",
    question: "45° Doğu boylamında yerel saat 14:20 iken aynı anda 30° Doğu boylamında yerel saat kaçtır?",
    steps: ["Aynı yarımkürede boylam farkı çıkarılır: 45° - 30° = 15°", "Zaman farkı: 15 × 4 dakika = 60 dakika (1 saat)", "30° Doğu daha batıda olduğu için saat geridir: 14:20 - 01:00"],
    answer: "Cevap: Saat 13:20",
  },
  {
    email: "gamze.ozturk.cog@community.zigo.app", area: "TYT Coğrafya", grade: "10-12. Sınıf", palette: "emerald",
    layout: "formula_sheet", badge: "TYT Coğrafya • Türkiye Yer Şekilleri",
    title: "Türkiye'de Kıvrım ve Kırık Dağların Oluşumu",
    caption: "Ege Bölgesi'ndeki dağlar (Kaz, Madra, Yunt, Boz, Aydın, Menteşe) sert tabakaların kırılmasıyla (Horst-Graben) oluşmuştur.",
    formula: "Kuzey Anadolu & Toroslar: Kıvrım  |  Ege: Kırık",
    why: "Esnek tabakalar yan basınçlarla kıvrılır (Antiklinal-Senklinal), sert tabakalar ise kırılarak Horst (yüksek) ve Graben (çöküntü) oluşturur.",
    trap: "Ege'deki Nur (Amanos) Dağları Hatay'da yer almasına rağmen oluşum bakımından kırık (Horst) dağdır!",
  },
  {
    email: "gamze.ozturk.cog@community.zigo.app", area: "AYT Coğrafya", grade: "11-12. Sınıf", palette: "amber",
    layout: "vs_matrix", badge: "Coğrafya • Dış Kuvvetler",
    title: "Delta Ovası ve Haliç Oluşum Şartları",
    caption: "Bir kıyıda gelgit genliği yüksekse akarsuyun getirdiği alüvyonlar birikemez ve Haliç oluşur; gelgit zayıfsa Delta oluşur.",
    leftLabel: "Delta Ovası (Çukurova, Bafra)", rightLabel: "Haliç (Okyanus Kıyıları)",
    rows: [
      ["Gelgit genliği az olan iç denizlerde", "Gelgit genliği fazla olan okyanus kıyısında"],
      ["Kıta sahanlığı geniş ve kıyı sığ olmalı", "Kıyı akıntıları alüvyonu süpürür"],
      ["Akarsu bol alüvyon taşımalıdır", "Türkiye'de gelgit az olduğu için görülmez"],
    ],
  },

  // 10. pelin.eren.felsefe (3)
  {
    email: "pelin.eren.felsefe@community.zigo.app", area: "TYT Felsefe", grade: "10-12. Sınıf", palette: "violet",
    layout: "worked_problem", badge: "TYT Felsefe • Paragraf Yorum",
    title: "Felsefi Metinde Temel Soruyu Yakalama",
    caption: "TYT Felsefe soruları metnin ana kavramını (Bilgi, Varlık, Ahlak, Sanat, Siyaset) doğru saptadığınızda %90 oranında çözülür.",
    question: "'Doğru bilgiye ne salt akılla ne de salt duyularla ulaşabiliriz; duyular ham veriyi sağlar, akıl ise onu şekillendirir.' görüşü hangi akıma aittir?",
    steps: ["Sadece akıl diyen Rasyonalizm, sadece deney diyen Empirizm elenir", "Duyu verisi + aklın formlarını birleştiren filozof Immanuel Kant'tır", "Kant'ın bu uzlaştırıcı bilgi felsefesi akımı Kritisizm'dir"],
    answer: "Cevap: Kritisizm (Eleştiricilik)",
  },
  {
    email: "pelin.eren.felsefe@community.zigo.app", area: "TYT Felsefe", grade: "11-12. Sınıf", palette: "indigo",
    layout: "formula_sheet", badge: "TYT Felsefe • Siyaset",
    title: "Toplumsal Sözleşme Kuramcıları: Hobbes, Locke, Rousseau",
    caption: "Devletin doğa durumundan insanların kendi iradeleriyle yaptığı bir sözleşmeyle doğduğunu savunan bu üç filozof sıkça karşılaştırılır.",
    formula: "Hobbes (Mutlakiyet) | Locke (Liberalizm) | Rousseau (Demokrasi)",
    why: "Hobbes 'İnsan insanın kurdudur' diyerek güçlü devleti, Locke bireysel mülkiyet ve özgürlüğü, Rousseau ise genel iradeyi savunur.",
    trap: "Doğal hukuk ve toplumsal sözleşmeciler devleti yapay (sonradan kurulan) bir kurum olarak görürler!",
  },
  {
    email: "pelin.eren.felsefe@community.zigo.app", area: "TYT Felsefe", grade: "10-12. Sınıf", palette: "sky",
    layout: "vs_matrix", badge: "TYT Felsefe • Din Felsefesi",
    title: "Teizm, Deizm ve Panteizm Ayrımı",
    caption: "Tanrı-evren ilişkisinde vahiy ve müdahale kabul edilip edilmediğine bakarak kavramları kolayca ayırabilirsiniz.",
    leftLabel: "Teizm vs Deizm", rightLabel: "Panteizm (Tümtanrıcılık)",
    rows: [
      ["Teizm: Tanrı evreni yaratır ve müdahale eder", "Tanrı ve evren özdeştir, ayrı değildir"],
      ["Deizm: Tanrı yaratır ama müdahale etmez", "Spinoza en önemli temsilcisidir"],
      ["Teizm peygamber ve vahyi kabul eder", "Her şey Tanrı'nın bir görünümüdür"],
    ],
  },

  // 11. melis.korkmaz.eng (3)
  {
    email: "melis.korkmaz.eng@community.zigo.app", area: "5-8. Sınıf İngilizce", grade: "LGS & YDT", palette: "sky",
    layout: "worked_problem", badge: "İngilizce • Cloze Test",
    title: "Relative Clauses: Who, Which ve Where Seçimi",
    caption: "Boşluktan önce yer ismi (city, school) varsa hemen 'where' işaretlemeyin! Arkasından fiil geliyorsa 'which/that' kullanılır.",
    question: "'This is the library _____ I borrowed three science books yesterday.' vs '... _____ has over 10,000 books.'",
    steps: ["1. cümlede boşluktan sonra özne+fiil (I borrowed) var → yer bildirir: WHERE", "2. cümlede boşluktan sonra doğrudan fiil (has) var → özne eksik: WHICH", "Kural: Yer + S + V → where; Yer + V → which/that"],
    answer: "Cevap: 1. where  |  2. which (that)",
  },
  {
    email: "melis.korkmaz.eng@community.zigo.app", area: "5-8. Sınıf İngilizce", grade: "8-12. Sınıf", palette: "emerald",
    layout: "formula_sheet", badge: "İngilizce • Modals",
    title: "Mustn't vs Don't Have To: Yasak mı Gereksizlik mi?",
    caption: "Türkçede ikisi de '-meli/-malı' ile karıştırıldığı için öğrencilerin en çok puan kaybettiği modal ayrımı budur.",
    formula: "Mustn't = YASAK!  |  Don't have to = GEREK YOK",
    why: "'You mustn't park here' (Buraya park etmek yasaktır). 'You don't have to come early' (Erken gelmek zorunda değilsin, istersen gel).",
    trap: "Geçmiş zamanda zorunluluk 'must' ile değil, her zaman 'had to' ile ifade edilir!",
  },
  {
    email: "melis.korkmaz.eng@community.zigo.app", area: "5-8. Sınıf İngilizce", grade: "LGS & YDT", palette: "amber",
    layout: "vs_matrix", badge: "İngilizce • Prepositions",
    title: "Zaman Edatları: IN, ON ve AT Kullanımı",
    caption: "Genelden özele indikçe IN (yıl/ay) → ON (gün/tarih) → AT (saat/an) sıralaması hiç şaşmaz.",
    leftLabel: "IN / ON (Geniş Zaman)", rightLabel: "AT (Kesin Saat / An)",
    rows: [
      ["IN: 2026, May, summer, the morning", "AT: 08:30, noon, midnight, night"],
      ["ON: Monday, 19 May, weekdays", "AT: the weekend (UK) / weekends"],
      ["İstisna: at night, in the evening", "İstisna: on Christmas Day (gün varsa ON)"],
    ],
  },

  // 12. hakan.uzun.de (3)
  {
    email: "hakan.uzun.de@community.zigo.app", area: "5-8. Sınıf Almanca", grade: "9-12. Sınıf", palette: "amber",
    layout: "worked_problem", badge: "Almanca • Wechselpräpositionen",
    title: "In / Auf / An: Wohin (Akkusativ) vs Wo (Dativ)",
    caption: "Yönelme (nereye?) varsa Akkusativ, sabit konum (nerede?) varsa Dativ kullanılır!",
    question: "'Ich gehe in _____ Schule.' vs 'Ich bin in _____ Schule.' (die Schule)",
    steps: ["1. cümle: 'gehen' (gitmek → nereye? Wohin?) → Akkusativ ister", "Die Schule artikeli Akkusativ'de 'die' kalır: in die Schule", "2. cümle: 'sein' (olmak → nerede? Wo?) → Dativ ister: die → der (in der Schule)"],
    answer: "Cevap: 1. in die Schule  |  2. in der Schule",
  },
  {
    email: "hakan.uzun.de@community.zigo.app", area: "5-8. Sınıf Almanca", grade: "9-12. Sınıf", palette: "indigo",
    layout: "formula_sheet", badge: "Almanca • Bağlaçlar",
    title: "'Weil' Bağlacı ile Fiili Sona Gönderme Kuralı",
    caption: "Almancada 'weil' (çünkü) yan cümle kurar ve çekimli fiili yan cümlenin en sonuna atar!",
    formula: "Ich lerne, WEIL ich morgen eine Prüfung HABE.",
    why: "'denn' ve 'weil' ikisi de 'çünkü' demektir; fakat 'denn' fiilin yerini değiştirmez (2. sıra), 'weil' ise fiili en sona gönderir.",
    trap: "Modal fiil varsa 'weil' cümlesinde çekimli modal fiil en sonda, mastar fiilden de sonra gelir: '...weil ich lernen muss.'!",
  },
  {
    email: "hakan.uzun.de@community.zigo.app", area: "5-8. Sınıf Almanca", grade: "9-12. Sınıf", palette: "sky",
    layout: "vs_matrix", badge: "Almanca • Olumsuzluk",
    title: "Nicht mi Kein mı? Olumsuzluk Ayrımı",
    caption: "İsimlerin (ein/belirsiz veya artikelsiz isim) olumsuzunda 'kein', fiil ve sıfatların olumsuzunda 'nicht' kullanılır.",
    leftLabel: "KEIN / KEINE (İsimler)", rightLabel: "NICHT (Fiil / Sıfat / Belirli)",
    rows: [
      ["Ich habe kein Buch. (Kitabım yok)", "Das Buch ist nicht teuer. (Pahalı değil)"],
      ["İsim önünde artikelsiz/ein yerine geçer", "Fiili olumsuz yapar: Ich schlafe nicht."],
      ["İsmin cinsine ve haline göre çekimlenir", "Asla ek almaz, sabit kalır"],
    ],
  },

  // 13. esra.demirbas.ilkokul (3)
  {
    email: "esra.demirbas.ilkokul@community.zigo.app", area: "4. Sınıf Matematik", grade: "3-4. Sınıf", palette: "emerald",
    layout: "worked_problem", badge: "İlkokul • Matematik",
    title: "Zihinden Bölme ve Kalan Yorumlama Problemi",
    caption: "İlkokul problemlerinde öğrenciler bölme işlemini doğru yapsa bile kalanı sonuca eklemeyi unutabiliyor. Hikayeyi canlandırmak çözüm sağlar.",
    question: "46 öğrenci 4 kişilik masalara oturacaktır. Hiçbir öğrenci ayakta kalmaması için en az kaç masa gerekir?",
    steps: ["46'yı 4'e bölelim: 46 ÷ 4 = 11 masa (44 öğrenci oturur)", "Kalan 2 öğrenci ayakta kalamayacağı için 1 masa daha gerekir", "Toplam gereken masa sayısı: 11 + 1 = 12 masa"],
    answer: "Cevap: En az 12 masa gerekir",
  },
  {
    email: "esra.demirbas.ilkokul@community.zigo.app", area: "1-4. Sınıf Türkçe", grade: "2-4. Sınıf", palette: "sky",
    layout: "formula_sheet", badge: "İlkokul • Türkçe",
    title: "Heceleme ve Satır Sonu Bölme Kuralları",
    caption: "Satır sonunda tek harf bırakılmaz ve kesme işaretiyle ayrılan özel isimlerde ayrıca kısa çizgi kullanılmaz.",
    formula: "Türkçede iki ünlü arasında tek ünsüz varsa sonraki heceye geçer!",
    why: "Örnek: 'a-ra-ba', 'il-ko-kul', 'ba-şöğ-ret-men' (baş-öğ-ret-men değil, ba-şöğ-ret-men şeklinde hecelenir).",
    trap: "Satır sonunda 'a-\nraba' şeklinde tek ünlü harf yukarıda yalnız bırakılamaz!",
  },
  {
    email: "esra.demirbas.ilkokul@community.zigo.app", area: "3. Sınıf Matematik", grade: "1-4. Sınıf", palette: "amber",
    layout: "vs_matrix", badge: "İlkokul • Ölçme",
    title: "Çevre Uzunluğu ve Alan Kavramı Farkı",
    caption: "Çocuklar tel ile şeklin kenarını dolaşmayı (çevre) ve içini karelerle kaplamayı (alan) somut örnekle hemen ayırt eder.",
    leftLabel: "ÇEVRE (Kenar Toplamı)", rightLabel: "ALAN (İç Yüzey)",
    rows: [
      ["Bahçenin etrafına tel çekmek", "Odanın tabanına halı sermek"],
      ["Birimi cm, m, km'dir", "Birimi birimkare (cm², m²)'dir"],
      ["Tüm kenar uzunlukları toplanır", "Dikdörtgende: Uzun × Kısa kenar"],
    ],
  },

  // 14. murat.yildirim.fen (3)
  {
    email: "murat.yildirim.fen@community.zigo.app", area: "LGS Fen Bilimleri", grade: "8. Sınıf", palette: "amber",
    layout: "worked_problem", badge: "LGS Fen • Asit-Baz",
    title: "LGS Fen: pH Ölçeği ve Belirteç Sorusu",
    caption: "LGS'de deney tüpü ve renk değişimi soruları her yıl gelir. Turnusol ve fenolftalein renklerini tablo ile sabitleyin.",
    question: "pH değeri 3 olan X sıvısı ile pH değeri 11 olan Y sıvısı karıştırılıp içine mavi turnusol batırılırsa nasıl değişir?",
    steps: ["X (pH 3 < 7) asittir; Y (pH 11 > 7) kuvvetli bazdır", "Tam nötrleşme olmazsa pH 7'nin üstünde mi altında mı kalır bakılır", "Eşit hacim ve derişimde baz daha güçlüyse çözelti bazik kalır, mavi değişmez"],
    answer: "İpucu: Asit maviyi kırmızıya, baz kırmızıyı maviye çevirir!",
  },
  {
    email: "murat.yildirim.fen@community.zigo.app", area: "LGS Fen Bilimleri", grade: "8. Sınıf", palette: "indigo",
    layout: "formula_sheet", badge: "LGS Fen • Kalıtım",
    title: "Bezelyelerde Çaprazlama ve Fenotip Oranları",
    caption: "İki melez (Aa × Aa) bireyin çaprazlanmasında çekinik karakterin ortaya çıkma olasılığı her doğacak birey için %25'tir.",
    formula: "Aa × Aa  →  AA (%25) | Aa (%50) | aa (%25)",
    why: "Baskın fenotip oranı %75 (3/4), çekinik fenotip oranı %25 (1/4)'tür. Önceki çocukların durumu bir sonraki olasılığı etkilemez.",
    trap: "İki baskın fenotipli bireyin çekinik yavrusu oluyorsa ebeveynlerin ikisi de kesinlikle melez (Aa) olmak zorundadır!",
  },
  {
    email: "murat.yildirim.fen@community.zigo.app", area: "LGS Fen Bilimleri", grade: "8. Sınıf", palette: "emerald",
    layout: "vs_matrix", badge: "LGS Fen • Adaptasyon",
    title: "Modifikasyon vs Adaptasyon LGS Ayrımı",
    caption: "Adaptasyon kalıtsaldır ve nesilden nesle aktarılır; modifikasyon ise çevre şartı ortadan kalkınca geri döner ve kalıtsal değildir.",
    leftLabel: "MODİFİKASYON", rightLabel: "ADAPTASYON",
    rows: [
      ["Genlerin işleyişi değişir, kalıtsal değil", "Gen yapısı değişmiştir, kalıtsaldır"],
      ["Çuha çiçeğinin sıcaklığa göre rengi", "Kutup ayısının beyaz kürkü ve yağ tabakası"],
      ["Spor yapanın kaslanması, bronzlaşma", "Kaktüsün diken yapraklı olması"],
    ],
  },

  // 15. emre.yaman.kod (3)
  {
    email: "emre.yaman.kod@community.zigo.app", area: "5-8. Sınıf Teknoloji Tasarım", grade: "Ortaokul & Lise", palette: "indigo",
    layout: "worked_problem", badge: "Algoritma • Döngü Mantığı",
    title: "1'den N'e Kadar Çift Sayıların Toplamı",
    caption: "Döngü kurarken sayaç ve biriktirici (toplam) değişkenini döngü dışında sıfırlamayı unutmak en yaygın başlangıç hatasıdır.",
    question: "2 + 4 + 6 + ... + 20 toplamını hesaplayan döngü kaç kez çalışır ve sonuç nedir?",
    steps: ["Başlangıç toplam = 0; i değeri 2'den 20'ye 2'şer artar", "Döngü tam 10 kez çalışır (2, 4, 6, ..., 20)", "Gauss yöntemiyle doğrulama: 10 × (2 + 20) / 2 = 110"],
    answer: "Cevap: 10 adım, Toplam = 110",
  },
  {
    email: "emre.yaman.kod@community.zigo.app", area: "5-8. Sınıf Teknoloji Tasarım", grade: "Lise & Kodlama", palette: "sky",
    layout: "formula_sheet", badge: "Bilgisayar Bilimi • Karmaşıklık",
    title: "Big-O Notasyonu: Neden İkili Arama Çok Hızlı?",
    caption: "1 milyon kayıtlık sıralı bir listede tek tek aramak 1 milyon adım sürerken, İkili Arama (Binary Search) en fazla 20 adımda bulur!",
    formula: "Lineer Arama: O(n)  |  İkili Arama: O(log₂ n)",
    why: "İkili arama her adımda arama alanını tam ortadan ikiye böler. Veri boyutu 1.000 kat artsa bile adım sayısı sadece ~10 artar.",
    trap: "İkili Arama (Binary Search) yalnızca SIRALI (sorted) dizilerde çalışır; sırasız veride kullanılamaz!",
  },
  {
    email: "emre.yaman.kod@community.zigo.app", area: "5-8. Sınıf Teknoloji Tasarım", grade: "Ortaokul & Lise", palette: "rose",
    layout: "vs_matrix", badge: "Kodlama • Veri Yapıları",
    title: "Stack (Yığın) ve Queue (Kuyruk) Farkı",
    caption: "Tarayıcı geri tuşu Stack (LIFO), yazıcı veya yemek sırası ise Queue (FIFO) mantığıyla çalışır.",
    leftLabel: "STACK (LIFO)", rightLabel: "QUEUE (FIFO)",
    rows: [
      ["Son giren ilk çıkar (Last In First Out)", "İlk giren ilk çıkar (First In First Out)"],
      ["Üst üste dizilmiş tabaklar gibi", "Bilet gişesi sırası gibi"],
      ["Undo (Geri Al) ve fonksiyon çağrıları", "İşlemci görev sırası ve mesaj kuyruğu"],
    ],
  },

  // 16. deniz.aydin.pdr (3)
  {
    email: "deniz.aydin.pdr@community.zigo.app", area: "TYT Türkçe", grade: "LGS & YKS", palette: "violet",
    layout: "worked_problem", badge: "PDR • Sınav Stratejisi",
    title: "Deneme Sınavında Süre Yetmeme Problemini Çözme",
    caption: "Süre yetmemesinin %80 sebebi yavaş okumak değil, tek bir soruda inatlaşıp 4-5 dakika kaybetmektir.",
    question: "120 soruluk TYT'de Türkçe 55 dakika sürerse Matematik ve Fen'e nasıl sağlıklı süre kalır?",
    steps: ["Türkçeyi 40-45 dk bandına çekmek için paragrafta geri dönüşü azalt", "Sosyal (15 dk) ve Fen (15-20 dk) hızlı turlanarak tamamlanır", "Kalan ~85-90 dakika kesintisiz Matematik ve 2. tura ayrılır"],
    answer: "Hedef: Turlama ile son 15 dakikayı kontrol turuna bırakmak",
  },
  {
    email: "deniz.aydin.pdr@community.zigo.app", area: "LGS Türkçe", grade: "Tüm Sınıflar", palette: "emerald",
    layout: "formula_sheet", badge: "PDR • Öğrenme Bilimi",
    title: "Ebbinghaus Unutma Eğrisi ve Aralıklı Tekrar",
    caption: "Yeni öğrenilen bilginin %70'i 24 saat içinde tekrar edilmezse silinir. Doğru tekrar sıklığı hafızayı kalıcı kılar.",
    formula: "1. Gün → 3. Gün → 7. Gün → 21. Gün Tekrarı",
    why: "Her tekrar unutma eğrisini yukarı çeker ve bilginin uzun süreli belleğe aktarılmasını sağlar.",
    trap: "Aynı gün 5 saat arka arkaya okumak (bloke çalışma) yerine, farklı günlere yayılan 20 dakikalık aktif hatırlama çok daha kalıcıdır!",
  },
  {
    email: "deniz.aydin.pdr@community.zigo.app", area: "TYT Türkçe", grade: "LGS & YKS", palette: "amber",
    layout: "vs_matrix", badge: "PDR • Çalışma Kalitesi",
    title: "Pasif Çalışma vs Aktif Geri Çağırma",
    caption: "Renkli kalemle kitabın altını çizmek çalıştığınızı hissettirir ama asıl öğrenme kitabı kapatıp kendini test ettiğinde başlar.",
    leftLabel: "Pasif Çalışma (Düşük Verim)", rightLabel: "Aktif Geri Çağırma (Yüksek Verim)",
    rows: [
      ["Defteri veya kitabı baştan sona okumak", "Kitabı kapatıp boş kağıda özetlemek"],
      ["Çözümlü videoyu durdurmadan izlemek", "Soruyu önce kendi başına çözmeye çalışmak"],
      ["Yanlışlara sadece göz atıp geçmek", "Yanlışın nedenini yazıp 3 gün sonra çözmek"],
    ],
  },

  // 17. kerem.demirci.yks (3)
  {
    email: "kerem.demirci.yks@community.zigo.app", area: "TYT Matematik", grade: "YKS", palette: "indigo",
    layout: "worked_problem", badge: "YKS Koçluk • Net Artışı",
    title: "TYT 65 Netten 85+ Nete Çıkış Yol Haritası",
    caption: "65 net bandında takılan öğrencilerin sorunu konu bilmemek değil, orta-kolay sorularda dikkat hatası yapmak ve süre kaybetmektir.",
    question: "TYT'de ortalama 65 net yapan bir öğrenci en hızlı +20 neti nereden kazanır?",
    steps: ["İlk 12 Matematik + 10 Geometri temel sorusunda sıfır dikkat hatası (+6 net)", "Paragraf ve Dil Bilgisi hızını artırıp son 10 soruyu yetiştirme (+7 net)", "Sosyal/Fen'de çıkmış kavramların hızlı tekrarı (+7 net)"],
    answer: "Strateji: Zor soru kovalamadan kolay-orta sorularda %95 isabet!",
  },
  {
    email: "kerem.demirci.yks@community.zigo.app", area: "AYT Matematik", grade: "YKS", palette: "sky",
    layout: "formula_sheet", badge: "YKS Koçluk • Puan Ağırlığı",
    title: "YKS Yerleştirme Puanında AYT vs TYT Etkisi",
    caption: "Yerleştirme puanının %40'ını TYT, %60'ını ise AYT belirler. Kış aylarından itibaren ağırlık mutlaka AYT'ye kaymalıdır.",
    formula: "YKS Puanı = %40 TYT + %60 AYT (+ OBP)",
    why: "AYT'deki 1 netin standart sapma ve katsayı getirisi TYT'deki 1 netten yaklaşık 2 ila 2,5 kat daha yüksektir.",
    trap: "Sadece TYT denemesi çözüp AYT konularını ilkbahara bırakmak en büyük sıralama hatasıdır!",
  },
  {
    email: "kerem.demirci.yks@community.zigo.app", area: "TYT Matematik", grade: "YKS", palette: "emerald",
    layout: "vs_matrix", badge: "YKS Koçluk • Sınav Anatomisi",
    title: "TYT ve AYT Sınavlarının Temel Farkı",
    caption: "TYT hızlı yorum ve zaman yönetimini, AYT ise derin alan bilgisini ve işlem hakimiyetini ölçer.",
    leftLabel: "TYT (Temel Yeterlilik)", rightLabel: "AYT (Alan Yeterlilik)",
    rows: [
      ["120 soru · 165 dakika (Süre yarışı)", "80 soru (alan) · 180 dakika (Süre bol)"],
      ["Okuduğunu anlama ve hızlı çıkarım", "Kazanım, formül ve kavram derinliği"],
      ["Branş denemeleriyle hız kazanılır", "Konu bütünlüğü ve çoklu soru tipi gerekir"],
    ],
  },

  // 18. sinan.acar.kpss (3)
  {
    email: "sinan.acar.kpss@community.zigo.app", area: "TYT Tarih", grade: "KPSS", palette: "amber",
    layout: "worked_problem", badge: "KPSS • İnkılap Tarihi",
    title: "KPSS'de En Çok Karıştırılan: TBMM Dönemi Olayları",
    caption: "I. TBMM (1920-1923) savaş ve kurtuluş meclisidir; yaptığı tek büyük inkılap Saltanatın Kaldırılmasıdır.",
    question: "Aşağıdakilerden hangisi I. TBMM döneminde değil, II. TBMM (1923-1927) döneminde gerçekleşmiştir?",
    steps: ["Saltanatın Kaldırılması: 1 Kasım 1922 → I. TBMM dönemi", "Lozan Barış Antlaşması imzası: 24 Temmuz 1923 (I. TBMM seçimleri sonrası, II. TBMM onayladı)", "Cumhuriyetin İlanı (29 Ekim 1923) ve Halifeliğin Kaldırılması → II. TBMM"],
    answer: "Kural: I. TBMM Savaş Meclisi, II. TBMM İnkılap Meclisidir!",
  },
  {
    email: "sinan.acar.kpss@community.zigo.app", area: "TYT Matematik", grade: "KPSS", palette: "indigo",
    layout: "formula_sheet", badge: "KPSS • Vatandaşlık",
    title: "1982 Anayasasına Göre Kanun Yapım ve Onay Süreci",
    caption: "KPSS Vatandaşlık sorularında gün sayıları ve çoğunluk oranları doğrudan bilgi ölçer; kısa özetle ezberleyin.",
    formula: "Cumhurbaşkanı İnceleme Süresi: 15 Gün",
    why: "TBMM tarafından kabul edilen kanunu Cumhurbaşkanı 15 gün içinde yayımlar veya tekrar görüşülmek üzere TBMM'ye geri gönderir.",
    trap: "Geri gönderilen kanunu TBMM üye tamsayısının salt çoğunluğu (301 milletvekili) ile aynen kabul ederse Cumhurbaşkanı yayımlamak zorundadır!",
  },
  {
    email: "sinan.acar.kpss@community.zigo.app", area: "TYT Coğrafya", grade: "KPSS", palette: "emerald",
    layout: "vs_matrix", badge: "KPSS • Türkiye Coğrafyası",
    title: "Türkiye'de Kıyı Tipleri Eşleştirmesi",
    caption: "Dağların kıyıya uzanış yönü Türkiye'deki kıyı tiplerini doğrudan belirler; harita üzerinde 4 bölgeyi netleştirin.",
    leftLabel: "Boyuna & Enine Kıyılar", rightLabel: "Özel Kıyı Tipleri",
    rows: [
      ["Boyuna: Karadeniz ve Akdeniz (dağ paralel)", "Ria Tipi: İstanbul-Çanakkale Boğazları, Menteşe"],
      ["Enine: Ege kıyıları (dağ dik, girinti çok)", "Dalmaçya Tipi: Finike - Kaş kıyıları (Antalya)"],
      ["Boyuna kıyıda doğal liman azdır", "Limanlı Kıyı: Büyükçekmece - Küçükçekmece"],
    ],
  },

  // 19. nihal.kaya.ozel (3)
  {
    email: "nihal.kaya.ozel@community.zigo.app", area: "1-4. Sınıf Türkçe", grade: "Özel Eğitim", palette: "emerald",
    layout: "worked_problem", badge: "Özel Eğitim • Uygulama",
    title: "Görsel Ayırt Etme ve Karıştırılan Harfler (b-d / p-q)",
    caption: "Harf yönlerini karıştıran öğrencilerde soyut tekrar yerine motor hareket ve görsel ipucu birleştirildiğinde kalıcılık sağlanır.",
    question: "Okuma-yazmada 'b' ve 'd' harflerini sık karıştıran öğrenciye en etkili destek nasıl verilir?",
    steps: ["İki elin başparmağını yukarı kaldırarak 'yatak (bed)' görseli oluşturulur", "Sol el 'b', sağ el 'd' şeklini alır ve kelimenin başı-sonu somutlaşır", "Kum tepsisi veya dokunsal kartlarla harf yönü el hareketiyle pekiştirilir"],
    answer: "Yöntem: Çoklu duyusal (görsel + dokunsal + kinestetik) destek",
  },
  {
    email: "nihal.kaya.ozel@community.zigo.app", area: "1-4. Sınıf Hayat Bilgisi", grade: "Özel Eğitim", palette: "sky",
    layout: "formula_sheet", badge: "Özel Eğitim • İletişim",
    title: "Yönerge Verirken 3 Adımlı Netlik Kuralı",
    caption: "Uzun ve çoklu yönergeler yerine tek, net ve göz temasıyla verilen kısa adımlar çocuğun başarma oranını artırır.",
    formula: "Göz Teması + Tek Eylem + Somut Bitiş",
    why: "'Odanı topla, kitabını aç ve matematik çöz' yerine önce 'Matematik defterini açalım' demek bilişsel yükü azaltır.",
    trap: "Olumsuz ifadeler ('Koşma, dökme') yerine olumlu hedef davranışı ('Yavaş yürü, iki elinle tut') söylemek çok daha etkilidir!",
  },
  {
    email: "nihal.kaya.ozel@community.zigo.app", area: "1-4. Sınıf Türkçe", grade: "Özel Eğitim", palette: "rose",
    layout: "vs_matrix", badge: "Özel Eğitim • Değerlendirme",
    title: "Hata Düzeltme: Destekleyici vs Baskıcı Yaklaşım",
    caption: "Özel öğrenme güçlüğünde hata anında verilen tepki, çocuğun okuma ve deneme cesaretini doğrudan belirler.",
    leftLabel: "Kaçınılması Gereken", rightLabel: "Destekleyici Yaklaşım",
    rows: [
      ["Yanlış okuduğunda hemen sözünü kesmek", "Cümleyi bitirmesini bekleyip nazikçe model olmak"],
      ["Akranlarıyla veya kardeşleriyle kıyaslamak", "Kendi önceki performansıyla gelişimini kutlamak"],
      ["Tek seferde uzun ödev yükü vermek", "Kısa molalarla küçük hedefleri tamamlamak"],
    ],
  },

  // 20. dilara.san.muzik (3)
  {
    email: "dilara.san.muzik@community.zigo.app", area: "1-4. Sınıf Müzik", grade: "Tüm Sınıflar", palette: "rose",
    layout: "worked_problem", badge: "Müzik Teorisi • Ölçü",
    title: "3/4'lük ve 4/4'lük Ölçüleri Tamamlama",
    caption: "Ölçü sayılarında üstteki rakam bir ölçüde kaç vuruş olduğunu, alttaki rakam ise 1 vuruşun hangi nota değerinde olduğunu gösterir.",
    question: "4/4'lük bir ölçüde 1 adet ikilik nota ve 1 adet dörtlük nota varsa ölçüyü tamamlamak için kaç vuruşluk nota gerekir?",
    steps: ["4/4'lük ölçüde toplam 4 dörtlük vuruş bulunmalıdır", "1 ikilik nota (2 vuruş) + 1 dörtlük nota (1 vuruş) = 3 vuruş kullanıldı", "Kalan süre: 4 - 3 = 1 vuruş (1 adet dörtlük nota veya 2 sekizlik)"],
    answer: "Cevap: 1 vuruş (1 dörtlük nota veya 1 dörtlük sus)",
  },
  {
    email: "dilara.san.muzik@community.zigo.app", area: "1-4. Sınıf Müzik", grade: "Ortaokul & Lise", palette: "indigo",
    layout: "formula_sheet", badge: "Müzik • Temel Kavramlar",
    title: "Değiştirici İşaretler: Diyez, Bemol ve Natürel",
    caption: "Enstrüman çalarken ve solfej okurken sesin yarım ses tizleşmesi veya pesleşmesi bu üç işaretle yönetilir.",
    formula: "Diyez (#): +½ Tiz  |  Bemol (b): -½ Pes  |  Natürel: İptal",
    why: "Diyez önüne geldiği notayı yarım ses inceltir (tizleştirir), bemol ise yarım ses kalınlaştırır (pesleştirir).",
    trap: "Ölçü başında (donanımda) bulunan diyez veya bemol, aksi natürel işaretle belirtilmedikçe tüm parça boyunca geçerlidir!",
  },
  {
    email: "dilara.san.muzik@community.zigo.app", area: "1-4. Sınıf Müzik", grade: "Tüm Sınıflar", palette: "emerald",
    layout: "vs_matrix", badge: "Müzik • Ses Türleri",
    title: "Nüans Terimleri: Gürlük ve Hız İfadeleri",
    caption: "Müzik eserlerindeki İtalyanca nüans terimleri sesin yüksekliğini (dinamik) ve eserin temposunu belirler.",
    leftLabel: "Gürlük (Ses Şiddeti)", rightLabel: "Hız (Tempo Terimleri)",
    rows: [
      ["p (Piano): Hafif / Yumuşak sesle", "Adagio / Largo: Ağır ve geniş tempoda"],
      ["f (Forte): Kuvvetli / Gür sesle", "Andante: Yürüyüş hızında orta tempo"],
      ["Crescendo: Sesi giderek artırarak", "Allegro / Presto: Çabuk ve canlı tempoda"],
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
      .in("email", [...new Set(QUALITY_POSTS_V4.map((p) => p.email))]),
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

  for (let i = 0; i < QUALITY_POSTS_V4.length; i += 1) {
    const item = QUALITY_POSTS_V4[i];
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

    const webpBuffer = await renderQualityWebp(item, user.full_name || "Doğrulanmış Öğretmen");
    const storagePath = `community/teacher-pack-4/${String(i + 1).padStart(3, "0")}-${slugify(item.title)}.webp`;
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
    const likes = tier < 55 ? 28 + (h % 64) : tier < 85 ? 92 + (h % 95) : 187 + (h % 140);
    const saves = Math.max(8, Math.round(likes * (0.34 + ((h % 24) / 100))));
    const shares = Math.max(2, Math.round(likes * (0.11 + (((h >> 4) % 13) / 100))));
    const comments = tier < 15 ? 0 : 1 + (h % 5);
    const createdAt = new Date(now - (i + 1) * 5 * 60 * 1000).toISOString();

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
      console.log(`Progress: ${created}/${QUALITY_POSTS_V4.length} quality posts created...`);
    }
  }

  console.log(JSON.stringify({ totalTarget: QUALITY_POSTS_V4.length, created, skipped }));
}

main().catch((err) => {
  console.error("Failed:", err);
  process.exit(1);
});
