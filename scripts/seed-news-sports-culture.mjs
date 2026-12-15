import crypto from "node:crypto";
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

function wrapLines(text, maxChars = 36, maxLines = 4) {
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
  indigo: { bg1: "#0f172a", bg2: "#1e3a8a", accent: "#93c5fd", pill: "#1e40af", highlight: "#2563eb" },
  emerald: { bg1: "#022c22", bg2: "#065f46", accent: "#6ee7b7", pill: "#047857", highlight: "#059669" },
  amber: { bg1: "#271406", bg2: "#92400e", accent: "#fcd34d", pill: "#b45309", highlight: "#d97706" },
  rose: { bg1: "#2e0614", bg2: "#9f1239", accent: "#fda4af", pill: "#be123c", highlight: "#e11d48" },
  sky: { bg1: "#082f49", bg2: "#0369a1", accent: "#7dd3fc", pill: "#075985", highlight: "#0284c7" },
  violet: { bg1: "#1e0b36", bg2: "#5b21b6", accent: "#c4b5fd", pill: "#6d28d9", highlight: "#7c3aed" },
};

async function renderAvatarWebp(fullName, paletteName) {
  const pal = PALETTES[paletteName] ?? PALETTES.indigo;
  const parts = fullName.trim().split(/\s+/);
  const initials = ((parts[0]?.[0] ?? "") + (parts[parts.length - 1]?.[0] ?? "")).toUpperCase();
  const svg = `
    <svg width="256" height="256" viewBox="0 0 256 256" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="av" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${pal.bg1}"/>
          <stop offset="100%" stop-color="${pal.highlight}"/>
        </linearGradient>
      </defs>
      <rect width="256" height="256" rx="128" fill="url(#av)"/>
      <text x="128" y="148" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="88" font-weight="800" fill="#ffffff">${escapeXml(initials)}</text>
    </svg>
  `;
  return sharp(Buffer.from(svg)).webp({ quality: 88 }).toBuffer();
}

async function renderTopicCardWebp(item, authorName) {
  const pal = PALETTES[item.palette || "indigo"];
  const titleLines = wrapLines(item.title, 28, 2);
  const titleSvg = titleLines
    .map(
      (l, i) =>
        `<text x="80" y="${210 + i * 52}" font-family="Segoe UI, Arial, sans-serif" font-size="42" font-weight="800" fill="#ffffff">${escapeXml(l)}</text>`,
    )
    .join("");

  let bodySvg = "";

  if (item.layout === "vs_matrix") {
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
  } else if (item.layout === "fact_quiz") {
    const qLines = wrapLines(item.question, 46, 3);
    const qSvg = qLines
      .map(
        (l, i) =>
          `<text x="115" y="${350 + i * 34}" font-family="Segoe UI, Arial, sans-serif" font-size="25" font-weight="700" fill="#f8fafc">${escapeXml(l)}</text>`,
      )
      .join("");
    const stepsSvg = item.points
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
      <text x="115" y="320" font-family="Segoe UI, Arial, sans-serif" font-size="17" font-weight="800" fill="${pal.accent}">${escapeXml(item.boxLabel || "BİLİYOR MUYDUNUZ?")}</text>
      ${qSvg}
      ${stepsSvg}
      <rect x="80" y="852" width="920" height="72" rx="20" fill="#10b981"/>
      <text x="540" y="897" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="800" fill="#ffffff">${escapeXml(item.highlight)}</text>
    `;
  } else {
    // info_card
    const cardsSvg = item.points
      .slice(0, 3)
      .map((pt, idx) => {
        const y = 340 + idx * 176;
        const wl = wrapLines(pt, 40, 3);
        const tSvg = wl
          .map(
            (line, wi) =>
              `<text x="165" y="${y + 52 + wi * 34}" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="700" fill="#0f172a">${escapeXml(line)}</text>`,
          )
          .join("");
        return `
          <rect x="80" y="${y}" width="920" height="148" rx="24" fill="#ffffff" fill-opacity="0.97"/>
          <circle cx="122" cy="${y + 74}" r="18" fill="${pal.highlight}"/>
          <text x="122" y="${y + 81}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="19" font-weight="800" fill="#ffffff">${idx + 1}</text>
          ${tSvg}
        `;
      })
      .join("");
    bodySvg = cardsSvg;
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
      <text x="965" y="990" text-anchor="end" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="#cbd5e1">Zigo · ${escapeXml(item.footerDomain)}</text>
    </svg>
  `;

  return sharp(Buffer.from(svg)).webp({ quality: 89 }).toBuffer();
}

const ACCOUNTS = [
  // Haber ve Gündem (105)
  {
    key: "haber_deniz",
    email: "deniz.korkmaz.haber@community.zigo.app",
    fullName: "Deniz Korkmaz",
    city: "İstanbul",
    district: "Kadıköy",
    areaId: 105,
    palette: "sky",
    bio: "Eğitim, bilim ve teknoloji gündemini öğrenciler için sade, doğrulanabilir özetlerle paylaşıyorum.",
  },
  {
    key: "haber_kerem",
    email: "kerem.arslan.gundem@community.zigo.app",
    fullName: "Kerem Arslan",
    city: "Ankara",
    district: "Çankaya",
    areaId: 105,
    palette: "indigo",
    bio: "Medya okuryazarlığı, ekonomi ve dünya gündemi üzerine haftalık analiz kartları.",
  },
  // Spor (106)
  {
    key: "spor_burcu",
    email: "burcu.yilmaz.spor@community.zigo.app",
    fullName: "Burcu Yılmaz",
    city: "İzmir",
    district: "Karşıyaka",
    areaId: 106,
    palette: "emerald",
    bio: "Spor bilimleri uzmanı. Öğrenciler için duruş sağlığı, egzersiz bilimi ve aktif yaşam rehberliği.",
  },
  {
    key: "spor_emre",
    email: "emre.demir.spor@community.zigo.app",
    fullName: "Emre Demir",
    city: "Bursa",
    district: "Nilüfer",
    areaId: 106,
    palette: "amber",
    bio: "Beden eğitimi öğretmeni & atletizm antrenörü. Olimpik sporlar, kurallar ve spor tarihi.",
  },
  // Genel Kültür (102)
  {
    key: "kultur_aylin",
    email: "aylin.sezer.kultur@community.zigo.app",
    fullName: "Aylin Sezer",
    city: "İstanbul",
    district: "Beşiktaş",
    areaId: 102,
    palette: "violet",
    bio: "Sanat tarihi, müzecilik ve UNESCO Dünya Mirası üzerine günlük genel kültür notları.",
  },
  {
    key: "kultur_omer",
    email: "omer.karaca.kultur@community.zigo.app",
    fullName: "Ömer Karaca",
    city: "Eskişehir",
    district: "Tepebaşı",
    areaId: 102,
    palette: "rose",
    bio: "Bilim tarihi, uzay keşifleri, dünya coğrafyası ve merak uyandıran genel kültür içerikleri.",
  },
];

const TOPIC_POSTS = [
  // 1. deniz.korkmaz.haber (Haber ve Gündem - 105)
  {
    accountKey: "haber_deniz", areaId: 105, palette: "sky", layout: "info_card",
    badge: "Haber & Gündem • Medya Okuryazarlığı", footerDomain: "Haber ve Gündem",
    title: "Bir Haberi Paylaşmadan Önce 3 Doğrulama Adımı",
    caption: "Sosyal medyada karşılaştığınız her başlık doğru değildir. Kaynağı, tarihi ve birincil veriyi kontrol ederek bilgi kirliliğinin önüne geçebilirsiniz.",
    points: [
      "Kaynağı Kontrol Et: Haberi ilk kim yayımladı, resmi veya güvenilir bir kurum mu?",
      "Tarihe Bak: Eski bir haber veya fotoğraf yeniymiş gibi dolaşıma sokulmuş olabilir.",
      "Çapraz Kontrol Yap: Aynı gelişmeyi en az iki bağımsız güvenilir kaynaktan doğrula.",
    ],
  },
  {
    accountKey: "haber_deniz", areaId: 105, palette: "indigo", layout: "vs_matrix",
    badge: "Haber & Gündem • Dijital Çağ", footerDomain: "Haber ve Gündem",
    title: "Dezenformasyon vs Misinformasyon Farkı",
    caption: "Yanlış bilgi bazen kasıtlı (dezenformasyon), bazen ise iyi niyetli ama hatalı paylaşım (misinformasyon) yoluyla yayılır.",
    leftLabel: "DEZENFORMASYON (Kasıtlı)", rightLabel: "MİSİNFORMASYON (Kasıtsız)",
    rows: [
      ["Bilerek ve manipülasyon amacıyla üretilir", "Doğru sanılarak iyi niyetle paylaşılır"],
      ["Sahte görsel, çarpıtılmış istatistik içerir", "Bağlamından kopuk alıntıdan doğabilir"],
      ["Tepki ve panik oluşturmayı hedefler", "Kaynak kontrolüyle kolayca önlenebilir"],
    ],
  },
  {
    accountKey: "haber_deniz", areaId: 105, palette: "emerald", layout: "fact_quiz",
    badge: "Haber & Gündem • Bilim Gündemi", footerDomain: "Haber ve Gündem",
    boxLabel: "TEKNOLOJİ & BİLİM ÖZETİ",
    title: "Yapay Zeka Haberlerini Okurken Nelere Dikkat Etmeli?",
    caption: "Yapay zeka ve çip teknolojileri gündemin merkezinde; abartılı manşetler yerine bilimsel makale ve somut ölçütlere odaklanmak gerekir.",
    question: "Bir teknoloji haberinin gerçek bir bilimsel ilerleme mi yoksa sadece pazarlama mı olduğunu nasıl anlarız?",
    points: [
      "Hakemli bilimsel dergi veya açık kaynak kod bağlantısı var mı?",
      "Bağımsız test (benchmark) sonuçları şeffaf biçimde paylaşılmış mı?",
      "Yalnızca tek bir şirketin basın bültenine mi dayanıyor?",
    ],
    highlight: "Kural: Kaynak + Bağımsız Test = Güvenilir Teknoloji Haberi",
  },
  {
    accountKey: "haber_deniz", areaId: 105, palette: "amber", layout: "info_card",
    badge: "Haber & Gündem • Eğitim Gündemi", footerDomain: "Haber ve Gündem",
    title: "Sınav ve Burs Duyurularında Resmi Kaynak Takibi",
    caption: "Sınav tarihleri, başvuru şartları ve burs ilanları konusunda yalnızca resmi kurum açıklamalarını esas almak mağduriyetleri önler.",
    points: [
      "MEB ve ÖSYM takvim güncellemelerini doğrudan resmi portallardan kontrol edin.",
      "Başvuru tarihlerini kişisel ajandanıza son günden 3 gün önceye not alın.",
      "Resmi olmayan formlara kimlik veya kişisel bilgilerinizi asla girmeyin.",
    ],
  },
  {
    accountKey: "haber_deniz", areaId: 105, palette: "rose", layout: "info_card",
    badge: "Haber & Gündem • İklim & Çevre", footerDomain: "Haber ve Gündem",
    title: "Yenilenebilir Enerji Gündeminde 3 Temel Kavram",
    caption: "Dünya enerji gündemini takip ederken güneş, rüzgar ve enerji depolama teknolojilerinin temel farklarını bilmek büyük resmi görmeyi sağlar.",
    points: [
      "Güneş ve Rüzgar: Karbon salımı olmadan elektrik üretir, depolama ile kesintisizleşir.",
      "Akıllı Şebekeler: Üretilen elektriği ihtiyaca göre şehirler arasında dengeler.",
      "Enerji Verimliliği: En temiz enerji, hiç israf edilmeden tasarruf edilen enerjidir.",
    ],
  },

  // 2. kerem.arslan.gundem (Haber ve Gündem - 105)
  {
    accountKey: "haber_kerem", areaId: 105, palette: "indigo", layout: "vs_matrix",
    badge: "Haber & Gündem • Ekonomi Okuryazarlığı", footerDomain: "Haber ve Gündem",
    title: "Haberlerde Enflasyon vs Deflasyon Kavramları",
    caption: "Ekonomi haberlerini doğru okumak için fiyatlar genel düzeyindeki artış ve düşüş kavramlarının anlamını netleştirmek gerekir.",
    leftLabel: "ENFLASYON (Fiyat Artışı)", rightLabel: "DEZENFLASYON & DEFLASYON",
    rows: [
      ["Fiyatlar genel düzeyinin sürekli artması", "Dezenflasyon: Artış hızının yavaşlaması"],
      ["Paranın satın alma gücünü düşürür", "Deflasyon: Fiyatların genel olarak düşmesi"],
      ["TÜFE ve ÜFE endeksleriyle ölçülür", "Uzun süreli deflasyon üretimi yavaşlatabilir"],
    ],
  },
  {
    accountKey: "haber_kerem", areaId: 105, palette: "sky", layout: "info_card",
    badge: "Haber & Gündem • Gazetecilik", footerDomain: "Haber ve Gündem",
    title: "Haber Metninin İskeleti: 5N1K Kuralı",
    caption: "İyi bir haber metni ilk iki paragrafta okuyucuya olayın tüm temel unsurlarını eksiksiz ve tarafsız biçimde sunar.",
    points: [
      "Ne, Nerede, Ne Zaman? — Olayın somut yer, zaman ve olgusal çerçevesi.",
      "Nasıl ve Neden? — Olayı doğuran sebepler ve gelişim süreci.",
      "Kim? — Olayın aktörleri, tanıkları ve resmi açıklamayı yapan kurum.",
    ],
  },
  {
    accountKey: "haber_kerem", areaId: 105, palette: "emerald", layout: "fact_quiz",
    badge: "Haber & Gündem • Yapay Zeka & Etik", footerDomain: "Haber ve Gündem",
    boxLabel: "GÜNCEL MEDYA REHBERİ",
    title: "Deepfake (Sahte Video/Ses) İçerikler Nasıl Anlaşılır?",
    caption: "Yapay zeka ile üretilen sahte ses ve görüntüler gündemde sıkça yer alıyor; küçük görsel tutarsızlıkları fark etmek önemli.",
    question: "Şüpheli bir video veya ses kaydının yapay zeka üretimi olup olmadığını nasıl anlarız?",
    points: [
      "Dudak hareketi ile ses senkronizasyonunda ve göz kırpma ritminde yapaylık var mı?",
      "Yüz kenarlarında, kulaklarda veya gözlük yansımalarında bulanıklık görülüyor mu?",
      "Söz konusu kişi veya kurumun resmi hesaplarında bu açıklama yer alıyor mu?",
    ],
    highlight: "Altın İlke: Şüpheli videoyu paylaşma, önce resmi kaynağı kontrol et!",
  },
  {
    accountKey: "haber_kerem", areaId: 105, palette: "amber", layout: "info_card",
    badge: "Haber & Gündem • İstatistik Okuma", footerDomain: "Haber ve Gündem",
    title: "Haberlerde Grafik ve Yüzde Oyunlarına Dikkat",
    caption: "Aynı veri ekseni kesilerek veya mutlak sayı yerine sadece yüzde verilerek bambaşka bir algı oluşturulabilir.",
    points: [
      "Dikey eksen sıfırdan mı başlıyor, yoksa farkı büyütmek için kırpılmış mı?",
      "%100 artış kulağa büyük gelir ama 1'den 2'ye çıkmak da %100 artıştır; mutlak sayıya bak.",
      "Anket haberlerinde örneklem büyüklüğü ve kimin finanse ettiği belirtilmiş mi?",
    ],
  },
  {
    accountKey: "haber_kerem", areaId: 105, palette: "violet", layout: "vs_matrix",
    badge: "Haber & Gündem • Haber Türleri", footerDomain: "Haber ve Gündem",
    title: "Haber Metni ile Köşe Yazısı (Yorum) Farkı",
    caption: "Bir gazetede okuduğunuz yazının nesnel bir haber mi yoksa yazarın kişisel görüşü mü olduğunu ayırmak bilinçli okurluğun temelidir.",
    leftLabel: "HABER METNİ (Nesnel)", rightLabel: "KÖŞE YAZISI / ANALİZ (Öznel)",
    rows: [
      ["Doğrulanabilir olgu ve verilere dayanır", "Yazarın kişisel yorum ve bakış açısını içerir"],
      ["Tarafsız, sade ve açık bir dil kullanır", "İkna edici, eleştirel veya edebi üslup taşır"],
      ["Ters piramit tekniğiyle önem sırasına konur", "Bir görüşü savunur veya tartışma açar"],
    ],
  },

  // 3. burcu.yilmaz.spor (Spor - 106)
  {
    accountKey: "spor_burcu", areaId: 106, palette: "emerald", layout: "info_card",
    badge: "Spor • Öğrenci Sağlığı", footerDomain: "Spor & Sağlık",
    title: "Ders Çalışan Öğrenciler İçin 5 Dakikalık Duruş Reset",
    caption: "Uzun süre masa başında oturmak boyun ve sırt kaslarını kasar; çalışma molalarında 5 dakikalık hareket odaklanmayı da tazeler.",
    points: [
      "Omuz Yuvarlama: Her 45 dakikada bir omuzları geriye doğru 10 kez çevirin.",
      "Boyun Esnetme: Başınızı sağa ve sola nazikçe eğerek 15'er saniye bekleyin.",
      "Ayağa Kalk ve Yürü: 5 dakikalık molada ekrana değil, yürüyüşe ve suya yönelin.",
    ],
  },
  {
    accountKey: "spor_burcu", areaId: 106, palette: "sky", layout: "vs_matrix",
    badge: "Spor • Antrenman Bilimi", footerDomain: "Spor & Sağlık",
    title: "Aerobik vs Anaerobik Egzersiz Farkı",
    caption: "Dayanıklılık koşuları aerobik enerji sistemini geliştirirken, kısa süreli patlayıcı sprint ve ağırlık antrenmanları anaerobiktir.",
    leftLabel: "AEROBİK (Oksijenli)", rightLabel: "ANAEROBİK (Kısa & Yoğun)",
    rows: [
      ["Tempolu yürüyüş, koşu, yüzme, bisiklet", "100m sprint, ağırlık kaldırma, sıçrama"],
      ["Kalp-akciğer dayanıklılığını artırır", "Kas gücü ve patlayıcı kuvveti geliştirir"],
      ["Uzun süreli ve orta tempoludur", "Kısa süreli ve yüksek şiddetlidir"],
    ],
  },
  {
    accountKey: "spor_burcu", areaId: 106, palette: "amber", layout: "fact_quiz",
    badge: "Spor • Beslenme & Hidrasyon", footerDomain: "Spor & Sağlık",
    boxLabel: "SPOR BİLİMİ İPUCU",
    title: "Antrenman ve Ders Öncesi Su Tüketimi",
    caption: "Vücutta %2 oranındaki hafif sıvı kaybı bile hem fiziksel performansı hem de zihinsel dikkati belirgin şekilde düşürür.",
    question: "Spor yaparken veya uzun deneme sınavı öncesinde hidrasyon nasıl yönetilmelidir?",
    points: [
      "Susama hissini beklemeden gün içine yayarak düzenli su için.",
      "Tek seferde çok fazla su içmek yerine yudum yudum tüketin.",
      "Şekerli gazlı içecekler yerine sade su veya maden suyu tercih edin.",
    ],
    highlight: "Doğru Hidrasyon = Daha Yüksek Odak + Daha Hızlı Toparlanma",
  },
  {
    accountKey: "spor_burcu", areaId: 106, palette: "rose", layout: "info_card",
    badge: "Spor • Sakatlık Önleme", footerDomain: "Spor & Sağlık",
    title: "Isınma ve Soğuma Neden Asla Atlanmamalı?",
    caption: "Doğrudan yüksek tempolu spora başlamak kas zorlanmalarına davetiye çıkarır; 8-10 dakikalık dinamik ısınma sakatlık riskini ciddi oranda azaltır.",
    points: [
      "Dinamik Isınma: Kas sıcaklığını ve eklem hareket açıklığını güvenli biçimde artırır.",
      "Ana Antrenman: Nabzı hedef bölgede tutarak verimli gelişim sağlar.",
      "Statik Soğuma: Antrenman sonunda nabzı yavaşça düşürür ve kas gerginliğini azaltır.",
    ],
  },
  {
    accountKey: "spor_burcu", areaId: 106, palette: "indigo", layout: "info_card",
    badge: "Spor • Uyku & Performans", footerDomain: "Spor & Sağlık",
    title: "Sporcular ve Öğrenciler İçin Uykunun Gücü",
    caption: "Kas onarımı ve öğrenilen motor becerilerin hafızaya yerleşmesi büyük ölçüde derin uyku evresinde gerçekleşir.",
    points: [
      "Gençler ve öğrenciler için düzenli 8-9 saat uyku hem boy gelişimi hem odak için kritiktir.",
      "Yatmadan 1 saat önce mavi ekran ışığını azaltmak uyku kalitesini artırır.",
      "Ağır antrenmanları uyku saatinden en az 2-3 saat önce tamamlamak idealdir.",
    ],
  },

  // 4. emre.demir.spor (Spor - 106)
  {
    accountKey: "spor_emre", areaId: 106, palette: "amber", layout: "info_card",
    badge: "Spor • Olimpiyat Tarihi", footerDomain: "Spor & Olimpiyat",
    title: "Olimpiyat Halkalarının Anlamı ve Kökeni",
    caption: "Pierre de Coubertin tarafından tasarlanan 5 iç içe geçmiş halka, dünyanın 5 kıtasının spor aracılığıyla birliğini simgeler.",
    points: [
      "Mavi, Sarı, Siyah, Yeşil, Kırmızı renkler + beyaz zemin tüm dünya bayraklarını kapsar.",
      "Modern Olimpiyat Oyunları ilk kez 1896 yılında Atina'da düzenlenmiştir.",
      "Olimpiyat sloganı: 'Daha Hızlı, Daha Yüksek, Daha Güçlü — Birlikte'.",
    ],
  },
  {
    accountKey: "spor_emre", areaId: 106, palette: "sky", layout: "vs_matrix",
    badge: "Spor • Basketbol & Voleybol", footerDomain: "Spor & Kurallar",
    title: "Basketbol vs Voleybol Temel Oyun Kuralları",
    caption: "Okul sporlarında en popüler iki salon sporunun süre, set ve saha kurallarını tek tabloda karşılaştırdık.",
    leftLabel: "BASKETBOL", rightLabel: "VOLEYBOL",
    rows: [
      ["Sahada her takımdan 5 oyuncu bulunur", "Sahada her takımdan 6 oyuncu bulunur"],
      ["4 periyot × 10 dk (FIBA) süreyle oynanır", "Süre sınırı yoktur; 3 set alan kazanır"],
      ["24 saniye hücum süresi kuralı vardır", "Topu karşıya geçirmek için en fazla 3 temas"],
    ],
  },
  {
    accountKey: "spor_emre", areaId: 106, palette: "emerald", layout: "fact_quiz",
    badge: "Spor • Atletizm", footerDomain: "Spor & Atletizm",
    boxLabel: "ATLETİZM BİLGİSİ",
    title: "Maraton Koşusu Neden Tam 42.195 Metredir?",
    caption: "Antik Yunan'daki Maraton efsanesinden doğan mesafe, 1908 Londra Olimpiyatları'nda kraliyet ailesinin izleyebilmesi için son halini aldı.",
    question: "1896'da 40 km olan maraton mesafesi nasıl 42 km 195 metre olarak standartlaştı?",
    points: [
      "1908 Londra Olimpiyatları'nda parkur Windsor Kalesi'nden stadyuma uzatıldı.",
      "Bitiş çizgisi kraliyet locasının tam önüne alınınca mesafe 42.195 m oldu.",
      "1921'de Dünya Atletizm Birliği bu mesafeyi resmi standart ilan etti.",
    ],
    highlight: "Resmi Maraton Mesafesi: 42 km 195 metre",
  },
  {
    accountKey: "spor_emre", areaId: 106, palette: "rose", layout: "info_card",
    badge: "Spor • Fair Play", footerDomain: "Spor & Değerler",
    title: "Sporda Fair Play (Dürüst Oyun) Kültürü",
    caption: "Gerçek şampiyonluk yalnızca skor tabelasında değil, rakibe ve kurallara gösterilen saygıda ölçülür.",
    points: [
      "Kazanırken alçakgönüllü olmak, kaybederken rakibi tebrik edebilmek.",
      "Hakem kararlarına ve oyun kurallarına her şartta saygı göstermek.",
      "Takım arkadaşını hata yaptığında eleştirmek yerine motive etmek.",
    ],
  },
  {
    accountKey: "spor_emre", areaId: 106, palette: "indigo", layout: "info_card",
    badge: "Spor • Türk Spor Tarihi", footerDomain: "Spor & Tarih",
    title: "Türk Spor Tarihinden İlham Veren Dönüm Noktaları",
    caption: "Genç sporcular için azim ve disiplinin simgesi olan olimpiyat ve dünya şampiyonluklarımızdan satır başları.",
    points: [
      "Yaşar Erkan: 1936 Berlin'de güreşte Türkiye'ye ilk olimpiyat altın madalyasını kazandırdı.",
      "Naim Süleymanoğlu: 'Cep Herkülü', 3 olimpiyat altını ve 46 dünya rekoruna imza attı.",
      "Filenin Sultanları & Mete Gazoz: Takım ve bireysel branşlarda dünya zirvesine ulaştı.",
    ],
  },

  // 5. aylin.sezer.kultur (Genel Kültür - 102)
  {
    accountKey: "kultur_aylin", areaId: 102, palette: "violet", layout: "info_card",
    badge: "Genel Kültür • Dünya Mirası", footerDomain: "Genel Kültür",
    title: "Göbeklitepe Neden İnsanlık Tarihini Değiştirdi?",
    caption: "Şanlıurfa'daki Göbeklitepe, günümüzden yaklaşık 11.600 yıl öncesine tarihlenen dünyanın bilinen en eski anıtsal tapınak alanıdır.",
    points: [
      "Mısır Piramitleri'nden yaklaşık 7.500 yıl daha eskidir.",
      "T biçimindeki dikilitaşlar, yerleşik tarım toplumundan önce inşa edilmiştir.",
      "2018 yılında UNESCO Dünya Mirası Listesi'ne kabul edilmiştir.",
    ],
  },
  {
    accountKey: "kultur_aylin", areaId: 102, palette: "amber", layout: "vs_matrix",
    badge: "Genel Kültür • Sanat Tarihi", footerDomain: "Genel Kültür",
    title: "Rönesans vs Barok Sanat Akımı Farkları",
    caption: "Müze veya tablo incelerken denge ve simetri görüyorsanız Rönesans, yoğun ışık-gölge dramı görüyorsanız Barok dönemdesiniz.",
    leftLabel: "RÖNESANS (15-16. yy)", rightLabel: "BAROK (17. yy)",
    rows: [
      ["Ölçü, simetri, denge ve sakinlik esastır", "Hareket, coşku ve dramatik anlatım baskındır"],
      ["Doğrusal perspektif ve anatomi uyumu", "Güçlü ışık-gölge kontrastı (Chiaroscuro)"],
      ["Leonardo da Vinci, Michelangelo, Raphael", "Caravaggio, Rembrandt, Rubens"],
    ],
  },
  {
    accountKey: "kultur_aylin", areaId: 102, palette: "emerald", layout: "fact_quiz",
    badge: "Genel Kültür • Türkiye Mirası", footerDomain: "Genel Kültür",
    boxLabel: "KÜLTÜR & MİMARİ",
    title: "Mimar Sinan'ın Üç Büyük Eseri: Çıraklık, Kalfalık, Ustalık",
    caption: "Osmanlı mimarisinin zirvesi Mimar Sinan, 50 yıla yaklaşan başmimarlık döneminde yüzlerce cami, köprü, hamam ve külliye inşa etmiştir.",
    question: "Mimar Sinan'ın 'Çıraklık, Kalfalık ve Ustalık eserim' diyerek tanımladığı üç başyapıtı hangileridir?",
    points: [
      "Çıraklık Eseri: Şehzade Camii (İstanbul, 1548)",
      "Kalfalık Eseri: Süleymaniye Camii (İstanbul, 1557)",
      "Ustalık Eseri: Selimiye Camii (Edirne, 1575)",
    ],
    highlight: "Selimiye Camii (Edirne) UNESCO Dünya Mirası Listesi'ndedir",
  },
  {
    accountKey: "kultur_aylin", areaId: 102, palette: "sky", layout: "info_card",
    badge: "Genel Kültür • Klasik Edebiyat", footerDomain: "Genel Kültür",
    title: "Dünya Edebiyatında Mutlaka Tanınması Gereken 3 Başyapıt",
    caption: "Genel kültür ve üniversite sınavlarında sıkça referans verilen dünya klasiklerinin temel temalarını özetledik.",
    points: [
      "Don Kişot (Cervantes): Modern romanın ilk büyük örneği; hayal ile gerçek çatışması.",
      "Suç ve Ceza (Dostoyevski): Vicdan, ahlak ve psikolojik derinliğin zirvesi.",
      "Sefiller (Victor Hugo): Adalet, merhamet ve toplumsal eşitsizlik üzerine dev eser.",
    ],
  },
  {
    accountKey: "kultur_aylin", areaId: 102, palette: "rose", layout: "info_card",
    badge: "Genel Kültür • Müzik & Kültür", footerDomain: "Genel Kültür",
    title: "Anadolu'nun Ses Mirası: Bağlama ve Makam Geleneği",
    caption: "Yunus Emre'den Neşet Ertaş'a uzanan sözlü kültür ve ozanlık geleneği, Anadolu'nun yaşayan hafızasıdır.",
    points: [
      "Aşıklık geleneği UNESCO Somut Olmayan Kültürel Miras Listesi'ndedir.",
      "Halk müziğinde uzun hava (serbest ritim) ve kırık hava (ölçülü ritim) temel iki türdür.",
      "Neşet Ertaş, Aşık Veysel ve Muharrem Ertaş bu geleneğin en büyük ustalarındandır.",
    ],
  },

  // 6. omer.karaca.kultur (Genel Kültür - 102)
  {
    accountKey: "kultur_omer", areaId: 102, palette: "rose", layout: "fact_quiz",
    badge: "Genel Kültür • Uzay & Astronomi", footerDomain: "Genel Kültür",
    boxLabel: "UZAY & BİLİM",
    title: "Güneş Işığı Dünya'ya Kaç Dakikada Ulaşır?",
    caption: "Evrendeki mesafeler o kadar büyüktür ki ışık bile Güneş ile Dünya arasındaki 150 milyon kilometreyi saniyede 300.000 km hızla ancak dakikalar içinde geçer.",
    question: "Güneş'ten çıkan bir ışık fotonu Dünya'ya yaklaşık kaç dakikada ulaşır?",
    points: [
      "Güneş-Dünya ortalama uzaklığı: ~149.600.000 km (1 Astronomik Birim)",
      "Işık hızı boşlukta saniyede yaklaşık 299.792 km'dir",
      "149.600.000 / 299.792 ≈ 499 saniye",
    ],
    highlight: "Cevap: Yaklaşık 8 dakika 19 saniye!",
  },
  {
    accountKey: "kultur_omer", areaId: 102, palette: "indigo", layout: "vs_matrix",
    badge: "Genel Kültür • Bilim Tarihi", footerDomain: "Genel Kültür",
    title: "İbn-i Sina ve El-Cezeri: Bilim Tarihine Katkılar",
    caption: "Orta Çağ İslam dünyasında yetişen bilim insanları tıp, matematik ve mühendislikte modern bilimin temellerini atmıştır.",
    leftLabel: "İBN-İ SİNA (Tıp & Felsefe)", rightLabel: "EL-CEZERİ (Sibernetik & Robotik)",
    rows: [
      ["El-Kanun fi't-Tıb yüzyıllarca Avrupa'da okutuldu", "Sibernetik ve robotik biliminin öncüsüdür"],
      ["Bulaşıcı hastalıklar ve karantina fikrini işledi", "Su saatleri ve otomatik mekanizmalar tasarladı"],
      ["Batı'da 'Avicenna' adıyla tanındı", "Diyarbakır Artuklu sarayında başmühendislik yaptı"],
    ],
  },
  {
    accountKey: "kultur_omer", areaId: 102, palette: "emerald", layout: "info_card",
    badge: "Genel Kültür • Dünya Coğrafyası", footerDomain: "Genel Kültür",
    title: "Kıtalar Hakkında Şaşırtıcı 3 Genel Kültür Gerçeği",
    caption: "Haritaya bakarken çoğu kişinin gözünden kaçan coğrafya rekorları genel kültür yarışmalarının favori sorularıdır.",
    points: [
      "Asya kıtası hem yüzölçümü hem nüfus bakımından dünyanın en büyük kıtasıdır.",
      "Afrika kıtası 54 bağımsız ülkeyle en fazla ülkeye sahip kıtadır.",
      "Antarktika kalıcı nüfusu olmayan tek kıtadır ve dünyanın en kurak çöllerinden biridir.",
    ],
  },
  {
    accountKey: "kultur_omer", areaId: 102, palette: "sky", layout: "info_card",
    badge: "Genel Kültür • İcatlar Tarihi", footerDomain: "Genel Kültür",
    title: "Dünyayı Değiştiren 3 Büyük İcat ve Zamanı",
    caption: "Matbaa, buhar makinesi ve internet insanlık tarihinde bilginin yayılma hızını kökten dönüştüren üç büyük sıçramadır.",
    points: [
      "1450'ler — Gutenberg Matbaası: Kitap üretimini hızlandırarak Rönesans ve bilimi yaydı.",
      "1760'lar — James Watt Buhar Makinesi: Sanayi Devrimi'nin ve modern ulaşımın motoru oldu.",
      "1989 — Tim Berners-Lee (WWW): Bilgiyi tüm dünyaya anlık erişilebilir hale getirdi.",
    ],
  },
  {
    accountKey: "kultur_omer", areaId: 102, palette: "amber", layout: "fact_quiz",
    badge: "Genel Kültür • Dil & Alfabe", footerDomain: "Genel Kültür",
    boxLabel: "TÜRK DÜNYASI KÜLTÜRÜ",
    title: "Türkçenin Bilinen En Eski Yazılı Belgeleri: Orhun Abideleri",
    caption: "8. yüzyılda Moğolistan'ın Orhun Vadisi'nde dikilen Göktürk Yazıtları, Türk adının geçtiği ilk Türkçe yazılı anıtlardır.",
    question: "Orhun (Göktürk) Yazıtları kimler adına dikilmiştir ve hangi bilgin tarafından çözülmüştür?",
    points: [
      "Bilge Kağan, Kül Tigin ve Vezir Tonyukuk adına 8. yüzyılda dikilmiştir.",
      "38 harfli Göktürk (Runik) alfabesiyle taşa kazınmıştır.",
      "1893 yılında Danimarkalı dilbilimci Vilhelm Thomsen tarafından çözülmüştür.",
    ],
    highlight: "İlk Çözülen Kelimeler: 'Tengri' ve 'Türk'",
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

  // Fetch existing auth users by email
  const authByEmail = new Map();
  let page = 1;
  while (true) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const users = data?.users ?? [];
    for (const u of users) {
      if (u.email) authByEmail.set(u.email.toLowerCase(), u);
    }
    if (users.length < 200) break;
    page += 1;
  }

  const password = process.env.SEED_DEMO_PASSWORD || `ZigoTopic_${crypto.randomBytes(6).toString("hex")}`;
  const accountIds = new Map();
  let accountsCreated = 0;

  for (const acc of ACCOUNTS) {
    const email = acc.email.toLowerCase();
    let userId = authByEmail.get(email)?.id;

    if (!userId) {
      const { data: createdUser, error: createErr } = await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: acc.fullName,
          role: "teacher",
          city: acc.city,
        },
      });
      if (createErr || !createdUser?.user) {
        throw new Error(`Failed creating auth user ${email}: ${createErr?.message}`);
      }
      userId = createdUser.user.id;
      accountsCreated += 1;
    }

    accountIds.set(acc.key, { id: userId, ...acc });

    const avatarBuf = await renderAvatarWebp(acc.fullName, acc.palette);
    const avatarPath = `community/${acc.key}.webp`;
    const { error: avErr } = await supabase.storage
      .from("avatars")
      .upload(avatarPath, avatarBuf, { contentType: "image/webp", upsert: true });
    if (avErr) throw avErr;
    const { data: avPub } = supabase.storage.from("avatars").getPublicUrl(avatarPath);

    const { error: upsertUserErr } = await supabase.from("users").upsert(
      {
        id: userId,
        email,
        full_name: acc.fullName,
        role: "teacher",
        city: acc.city,
        district: acc.district,
        bio: acc.bio,
        avatar_url: avPub.publicUrl,
        is_verified: true,
        is_premium: true,
        is_private: false,
        role_selection_completed: true,
        account_status: "active",
        reputation_score: 92,
        level: 6,
        total_points: 2300,
      },
      { onConflict: "id" },
    );
    if (upsertUserErr) throw upsertUserErr;

    // Assign education area in teacher_areas
    try {
      await supabase
        .from("teacher_areas")
        .upsert({ teacher_id: userId, area_id: acc.areaId }, { onConflict: "teacher_id,area_id" });
    } catch {
      // ignore if schema differs
    }
  }

  let postsCreated = 0;
  let postsSkipped = 0;
  const now = Date.now();

  for (let i = 0; i < TOPIC_POSTS.length; i += 1) {
    const item = TOPIC_POSTS[i];
    const acc = accountIds.get(item.accountKey);
    if (!acc) continue;

    const { data: existing } = await supabase
      .from("social_posts")
      .select("id")
      .eq("author_id", acc.id)
      .eq("title", item.title)
      .maybeSingle();

    if (existing) {
      postsSkipped += 1;
      continue;
    }

    const webpBuf = await renderTopicCardWebp(item, acc.fullName);
    const storagePath = `community/topic-pack-1/${String(i + 1).padStart(3, "0")}-${slugify(item.title)}.webp`;
    const { error: upErr } = await supabase.storage
      .from("social-media")
      .upload(storagePath, webpBuf, { contentType: "image/webp", upsert: true });
    if (upErr) throw upErr;

    const { data: pubData } = supabase.storage.from("social-media").getPublicUrl(storagePath);
    const h = hashString(`${acc.id}-${item.title}`);
    const tier = h % 100;
    const likes = tier < 55 ? 36 + (h % 62) : tier < 85 ? 98 + (h % 88) : 186 + (h % 130);
    const saves = Math.max(8, Math.round(likes * (0.32 + ((h % 22) / 100))));
    const shares = Math.max(3, Math.round(likes * (0.12 + (((h >> 4) % 14) / 100))));
    const comments = tier < 15 ? 0 : 1 + (h % 5);
    const createdAt = new Date(now - (i + 1) * 4 * 60 * 1000).toISOString();

    const { error: insErr } = await supabase.from("social_posts").insert({
      author_id: acc.id,
      area_id: item.areaId,
      title: item.title,
      caption: item.caption,
      media_url: pubData.publicUrl,
      media_type: "image",
      is_reel: false,
      is_discoverable: true,
      followers_only: false,
      target_audience: "all",
      target_grade: "Genel İlgi",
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
    postsCreated += 1;
  }

  console.log(
    JSON.stringify({
      accountsTotal: ACCOUNTS.length,
      accountsCreated,
      postsTarget: TOPIC_POSTS.length,
      postsCreated,
      postsSkipped,
    }),
  );
}

main().catch((err) => {
  console.error("Failed:", err);
  process.exit(1);
});
