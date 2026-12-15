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

const POSTS_V2 = [
  // 1. deniz.korkmaz.haber (105)
  {
    email: "deniz.korkmaz.haber@community.zigo.app", areaId: 105, palette: "sky", layout: "info_card",
    badge: "Haber & Gündem • Uzay Yarışı", footerDomain: "Haber ve Gündem",
    title: "Artemis ve Yeni Ay Görevleri Neyi Amaçlıyor?",
    caption: "1972'den bu yana ilk kez Ay çevresine ve güney kutbuna yönelik insanlı ve robotik görevler dünya bilim gündeminin başında yer alıyor.",
    points: [
      "Ay'ın güney kutbundaki su buzu rezervleri gelecekteki uzay üsleri için kritik.",
      "Ay yörüngesinde kurulacak istasyon Mars görevleri için sıçrama tahtası olacak.",
      "Özel uzay şirketleri fırlatma maliyetlerini yeniden kullanılabilir roketlerle düşürdü.",
    ],
  },
  {
    email: "deniz.korkmaz.haber@community.zigo.app", areaId: 105, palette: "indigo", layout: "vs_matrix",
    badge: "Haber & Gündem • Siber Güvenlik", footerDomain: "Haber ve Gündem",
    title: "Oltalama (Phishing) Mesajını Anında Tanıma",
    caption: "Gündemde sıkça yer alan hesap ele geçirme vakalarının büyük bölümü sahte banka veya kargo linklerine tıklanmasıyla başlıyor.",
    leftLabel: "SAHTE / OLTALAMA MESAJI", rightLabel: "RESMİ VE GÜVENLİ İLETİŞİM",
    rows: [
      ["'Hesabın 1 saat içinde kapatılacak!' aciliyeti", "Sakin bilgilendirme, tehdit dili içermez"],
      ["Alan adında ufak harf hileleri (zig0, bankaa)", "Tam resmi alan adı (zigo.com.tr, gov.tr)"],
      ["SMS/E-posta içinden şifre veya kart kodu ister", "İşlemi resmi uygulama üzerinden yapmanı ister"],
    ],
  },
  {
    email: "deniz.korkmaz.haber@community.zigo.app", areaId: 105, palette: "emerald", layout: "fact_quiz",
    badge: "Haber & Gündem • Yarı İletkenler", footerDomain: "Haber ve Gündem",
    boxLabel: "TEKNOLOJİ GÜNDEMİ",
    title: "Küresel Çip Krizi Neden Bu Kadar Önemli?",
    caption: "Telefonlardan elektrikli otomobillere ve yapay zeka veri merkezlerine kadar her cihaz nanometre ölçeğindeki işlemci çiplerine bağlıdır.",
    question: "Modern dünyada mikroçipler neden stratejik bir küresel gündem maddesi haline geldi?",
    points: [
      "Tek bir yapay zeka veri merkezi binlerce yüksek hızlı GPU çipi gerektiriyor.",
      "Üretim zinciri Tayvan, Hollanda, ABD ve Güney Kore arasında yüksek uzmanlığa dayalı.",
      "Ülkeler kendi çip üretim tesislerini kurmak için milyarlarca dolarlık teşvik açıklıyor.",
    ],
    highlight: "Nanometre küçüldükçe çipin hızı artar, enerji tüketimi düşer!",
  },
  {
    email: "deniz.korkmaz.haber@community.zigo.app", areaId: 105, palette: "amber", layout: "info_card",
    badge: "Haber & Gündem • Yeşil Dönüşüm", footerDomain: "Haber ve Gündem",
    title: "Elektrikli Araçlarda Katı Hal Bataryaları Nedir?",
    caption: "Otomotiv gündeminin en çok konuşulan teknolojisi katı hal bataryaları, daha kısa şarj süresi ve daha yüksek menzil vadediyor.",
    points: [
      "Mevcut lityum-iyon pillerdeki sıvı elektrolit yerine katı malzeme kullanılır.",
      "Yangın riskini azaltır ve aynı hacimde daha fazla enerji depolar.",
      "10-15 dakikada %80 şarja ulaşabilen yeni nesil tasarımlar test aşamasındadır.",
    ],
  },
  {
    email: "deniz.korkmaz.haber@community.zigo.app", areaId: 105, palette: "rose", layout: "info_card",
    badge: "Haber & Gündem • Telif & Yapay Zeka", footerDomain: "Haber ve Gündem",
    title: "Yapay Zeka Çağında Telif Hakları Tartışması",
    caption: "Üretken yapay zeka modellerinin kitap, müzik ve haber arşivleriyle eğitilmesi dünya genelinde yeni yasal düzenlemeleri gündeme getirdi.",
    points: [
      "İçerik üreticileri ve yayıncılar izinsiz veri taramasına karşı lisanslama talep ediyor.",
      "Avrupa Birliği Yapay Zeka Yasası (AI Act) şeffaflık ve eğitim verisi beyanı istiyor.",
      "Okul ve akademik çalışmalarda yapay zeka kullanımında kaynak belirtme etik bir şarttır.",
    ],
  },

  // 2. kerem.arslan.gundem (105)
  {
    email: "kerem.arslan.gundem@community.zigo.app", areaId: 105, palette: "indigo", layout: "info_card",
    badge: "Haber & Gündem • Ekonomi", footerDomain: "Haber ve Gündem",
    title: "Merkez Bankası Faiz Kararı Ekonomiyi Nasıl Etkiler?",
    caption: "Ekonomi bültenlerinin en kritik başlığı olan politika faizi, kredi maliyetlerinden tasarruf eğilimine kadar tüm piyasayı yönlendirir.",
    points: [
      "Faiz artışı: Kredileri pahalılaştırır, tüketim talebini yavaşlatarak enflasyonu düşürmeyi hedefler.",
      "Faiz indirimi: Yatırım ve harcamayı teşvik ederek ekonomik büyümeyi canlandırır.",
      "Merkez bankalarının temel önceliği fiyat istikrarını korumaktır.",
    ],
  },
  {
    email: "kerem.arslan.gundem@community.zigo.app", areaId: 105, palette: "sky", layout: "vs_matrix",
    badge: "Haber & Gündem • Veri Okuryazarlığı", footerDomain: "Haber ve Gündem",
    title: "Haberlerde Korelasyon vs Nedensellik Hatası",
    caption: "İki istatistiğin aynı anda artması, birinin diğerine sebep olduğu anlamına gelmez! Haberleri okurken bu ayrım çok önemlidir.",
    leftLabel: "KORELASYON (Birlikte Hareket)", rightLabel: "NEDENSELLİK (Sebep-Sonuç)",
    rows: [
      ["Yazın dondurma satışı ve güneş yanığı artar", "İkisinin de gerçek sebebi sıcak havadır"],
      ["İki veri tesadüfen aynı grafikte yükselebilir", "Biri doğrudan diğerini tetiklemelidir"],
      ["Sadece gözlemsel ilişki gösterir", "Kontrollü deney ve mekanizma ile kanıtlanır"],
    ],
  },
  {
    email: "kerem.arslan.gundem@community.zigo.app", areaId: 105, palette: "emerald", layout: "fact_quiz",
    badge: "Haber & Gündem • Küresel Kurumlar", footerDomain: "Haber ve Gündem",
    boxLabel: "DÜNYA GÜNDEMİ SÖZLÜĞÜ",
    title: "G20, OECD ve UNESCO Ne İş Yapar?",
    caption: "Uluslararası haberlerde sıkça geçen bu üç kurumun görev alanlarını bilmek küresel gelişmeleri anlamayı kolaylaştırır.",
    question: "Uluslararası haber bültenlerinde sıkça duyduğumuz G20, OECD ve UNESCO hangi alanlarda çalışır?",
    points: [
      "G20: Dünyanın en büyük 20 ekonomisinin finans ve küresel politika zirvesidir.",
      "OECD: Ekonomik iş birliği, kalkınma ve PISA eğitim raporlarını yayımlar.",
      "UNESCO: Eğitim, bilim ve dünya kültürel mirasının korunmasından sorumludur.",
    ],
    highlight: "Türkiye hem G20 hem OECD hem de UNESCO üyesidir!",
  },
  {
    email: "kerem.arslan.gundem@community.zigo.app", areaId: 105, palette: "amber", layout: "info_card",
    badge: "Haber & Gündem • Dijital Medya", footerDomain: "Haber ve Gündem",
    title: "Podcast ve Bülten Yayıncılığı Neden Büyüyor?",
    caption: "Hızlı ve gürültülü sosyal medya akışları yerine derinlemesine analiz sunan sesli yayınlar ve e-posta bültenleri yeniden popülerleşti.",
    points: [
      "Yolda veya yürüyüşte ekran yorgunluğu olmadan nitelikli bilgi dinleme imkanı sunar.",
      "Uzman gazeteci ve akademisyenlerle 30-45 dakikalık derin sohbetler içerir.",
      "Kısa başlıklardan ziyade bağlam ve arka plan öğrenmek isteyen gençler tercih ediyor.",
    ],
  },
  {
    email: "kerem.arslan.gundem@community.zigo.app", areaId: 105, palette: "violet", layout: "info_card",
    badge: "Haber & Gündem • Yerel Yönetim", footerDomain: "Haber ve Gündem",
    title: "Belediyeler ve Kent Gündemi: Temel Görevler",
    caption: "Şehir yaşamını doğrudan etkileyen ulaşım, imar, çevre ve kültür hizmetlerinin hangi yerel birimlerce yürütüldüğünü bilmek önemlidir.",
    points: [
      "Büyükşehir Belediyeleri: Toplu taşıma, ana arterler, su-kanalizasyon ve itfaiye.",
      "İlçe Belediyeleri: Mahalle temizliği, parklar, ruhsatlar ve yerel kültür merkezleri.",
      "Kent Konseyleri ve Gençlik Meclisleri vatandaşların karar süreçlerine katılımını sağlar.",
    ],
  },

  // 3. burcu.yilmaz.spor (106)
  {
    email: "burcu.yilmaz.spor@community.zigo.app", areaId: 106, palette: "emerald", layout: "fact_quiz",
    badge: "Spor • Kardiyo Bilimi", footerDomain: "Spor & Sağlık",
    boxLabel: "ANTRENMAN FİZYOLOJİSİ",
    title: "Zone 2 (Bölge 2) Kardiyo Neden Bu Kadar Popüler?",
    caption: "Maksimum nabzın %60-70 aralığında yapılan tempolu yürüyüş veya hafif koşu, mitokondri sayısını ve dayanıklılığı en verimli şekilde artırır.",
    question: "Aşırı yorulmadan yağ yakımı ve kalp dayanıklılığı sağlayan Zone 2 temposunu nasıl anlarız?",
    points: [
      "Koşarken veya hızlı yürürken yanınızdakiyle kısa cümlelerle konuşabilmelisiniz.",
      "Nefes nefese kalıyorsanız tempo fazla yüksektir (Zone 4-5'e çıkmışsınızdır).",
      "Haftada 2-3 kez 30-45 dakika uygulamak enerji seviyesini belirgin artırır.",
    ],
    highlight: "Test: Konuşabiliyorsan ama şarkı söyleyemiyorsan Zone 2'desin!",
  },
  {
    email: "burcu.yilmaz.spor@community.zigo.app", areaId: 106, palette: "sky", layout: "vs_matrix",
    badge: "Spor • Hareket Bilimi", footerDomain: "Spor & Sağlık",
    title: "Esneklik (Flexibility) vs Mobilite (Mobility)",
    caption: "Sadece bacağınıza uzanabilmek esnekliktir; eklemi tam hareket açıklığında kontrollü ve güçlü kullanabilmek ise mobilitedir.",
    leftLabel: "ESNEKLİK (Pasif Uzama)", rightLabel: "MOBİLİTE (Aktif Kontrol)",
    rows: [
      ["Kasın pasif olarak uzayabilme kapasitesi", "Eklemin aktif güçle tam açıda hareketi"],
      ["Statik esnetme ile geliştirilir", "Kontrollü eklem rotasyonlarıyla gelişir"],
      ["Kas kısalığını gidermeye yardımcı olur", "Spor performansını artırır, sakatlığı önler"],
    ],
  },
  {
    email: "burcu.yilmaz.spor@community.zigo.app", areaId: 106, palette: "amber", layout: "info_card",
    badge: "Spor • Koşu Tekniği", footerDomain: "Spor & Sağlık",
    title: "Koşuya Yeni Başlayanlar İçin 3 Temel Kural",
    caption: "İlk gün çok hızlı koşmaya çalışmak yerine vücudun eklem ve tendonlarını kademeli olarak alıştırmak sürdürülebilir sporun sırrıdır.",
    points: [
      "Yürü-Koş Yöntemi: 2 dk hafif koşu + 2 dk yürüyüş şeklinde 20 dakika ile başlayın.",
      "Haftalık %10 Kuralı: Toplam koşu mesafenizi bir haftada %10'dan fazla artırmayın.",
      "Doğru Ayakkabı: Ayağınıza tam uyan, yastıklaması iyi bir koşu ayakkabısı seçin.",
    ],
  },
  {
    email: "burcu.yilmaz.spor@community.zigo.app", areaId: 106, palette: "rose", layout: "info_card",
    badge: "Spor • Sporcu Beslenmesi", footerDomain: "Spor & Sağlık",
    title: "Antrenman Sonrası Toparlanma Öğünü Nasıl Olmalı?",
    caption: "Egzersiz sonrasında boşalan glikojen depolarını doldurmak ve kas onarımını desteklemek için dengeli bir öğün şarttır.",
    points: [
      "Karbonhidrat + Protein Dengesi: Yumurta, yoğurt veya tavuk yanında tam tahıl/meyve.",
      "Zamanlama: Antrenmandan sonraki ilk 1-2 saat içinde dengeli beslenmeye özen gösterin.",
      "Mineral Desteği: Terle kaybedilen sodyum ve potasyumu doğal gıdalarla geri koyun.",
    ],
  },
  {
    email: "burcu.yilmaz.spor@community.zigo.app", areaId: 106, palette: "indigo", layout: "info_card",
    badge: "Spor • Günlük Hareket", footerDomain: "Spor & Sağlık",
    title: "Ekran Başında Geçen Günü Dengeleyen 8.000 Adım",
    caption: "Bilimsel araştırmalar günde ortalama 7.000–8.000 adımın kalp sağlığını, ruh halini ve ders sonrası zihinsel berraklığı koruduğunu gösteriyor.",
    points: [
      "Okula veya durağa giderken bir durak önce inip 10 dakika yürüyün.",
      "Telefon görüşmelerinizi oturarak değil, oda içinde yürüyerek yapın.",
      "Asansör yerine 2-3 kat merdiven çıkmayı günlük alışkanlık haline getirin.",
    ],
  },

  // 4. emre.demir.spor (106)
  {
    email: "emre.demir.spor@community.zigo.app", areaId: 106, palette: "amber", layout: "fact_quiz",
    badge: "Spor • Futbol Kuralları", footerDomain: "Spor & Kurallar",
    boxLabel: "KURAL ANALİZİ",
    title: "Futbolda Ofsayt Kuralını 3 Adımda Anla",
    caption: "Futbol maçlarının en çok tartışılan kuralı ofsayt, aslında topun ayaktan çıktığı andaki konuma bakılarak net biçimde belirlenir.",
    question: "Hücum oyuncusu hangi durumda ofsayt pozisyonunda sayılır ve ne zaman ofsayt olmaz?",
    points: [
      "Top takım arkadaşından çıktığı anda rakip yarı sahada ve sondan 2. rakibin önündeyse.",
      "Taç atışı, köşe vuruşu (korner) ve kale vuruşunda doğrudan ofsayt OLMAZ!",
      "Oyuncu kendi yarı sahasındaysa veya toptan gerideyse ofsayt çalınmaz.",
    ],
    highlight: "Kritik An: Topun kaleye girdiği an değil, pasın atıldığı andır!",
  },
  {
    email: "emre.demir.spor@community.zigo.app", areaId: 106, palette: "sky", layout: "info_card",
    badge: "Spor • Tenis", footerDomain: "Spor & Kurallar",
    title: "Teniste Puanlama Neden 15 - 30 - 40 Şeklindedir?",
    caption: "Orta Çağ'da saat kadranı (15, 30, 45, 60) üzerinden tutulan skorların zamanla 45 yerine 40'a dönüşmesiyle bugünkü sistem oluşmuştur.",
    points: [
      "0 puan 'Love' olarak adlandırılır; ardından 15, 30 ve 40 gelir.",
      "40-40 eşitliğine 'Deuce' (Berabere) denir; oyunu kazanmak için 2 fark gerekir.",
      "6 oyun (en az 2 farkla) alan oyuncu 1 seti kazanır.",
    ],
  },
  {
    email: "emre.demir.spor@community.zigo.app", areaId: 106, palette: "emerald", layout: "vs_matrix",
    badge: "Spor • Yüzme", footerDomain: "Spor & Yüzme",
    title: "Yüzmede 4 Temel Stil ve Özellikleri",
    caption: "Olimpik havuzlarda yarışılan dört yüzme stilinin en hızlısı Serbest (Krawl), teknik açıdan en çok güç gerektireni ise Kelebek'tir.",
    leftLabel: "SERBEST & SIRTÜSTÜ", rightLabel: "KURBAĞALAMA & KELEBEK",
    rows: [
      ["Serbest: En hızlı ve en ekonomik yüzme stili", "Kurbağalama: Başlangıç için rahat, diz tekmesi"],
      ["Sırtüstü: Yüz yukarı bakar, nefes rahattır", "Kelebek: İki kol aynı anda, yunus tekmesi"],
      ["Alternatif kol ve ayak çırpışı kullanılır", "Senkronize ve simetrik vücut hareketi ister"],
    ],
  },
  {
    email: "emre.demir.spor@community.zigo.app", areaId: 106, palette: "indigo", layout: "info_card",
    badge: "Spor • Zihin Sporu", footerDomain: "Spor & Satranç",
    title: "Satrançta Açılışın 3 Altın İlkesi",
    caption: "İlk 10 hamlede vezirle erken saldırıya geçmek yerine taşları geliştirip şahı güvene almak oyun ortasında büyük üstünlük sağlar.",
    points: [
      "Merkezi Kontrol Et: e4, d4, e5, d5 karelerine piyon ve taşlarla baskı kur.",
      "Hafif Taşları Geliştir: Önce At ve Filleri oyuna sok, aynı taşı iki kez oynama.",
      "Erken Rok Yap: Şahı köşede güvene alıp Kaleleri birbirine bağla.",
    ],
  },
  {
    email: "emre.demir.spor@community.zigo.app", areaId: 106, palette: "rose", layout: "info_card",
    badge: "Spor • Takım Ruhu", footerDomain: "Spor & Antrenman",
    title: "Takım Sporlarında Saha İçi İletişim",
    caption: "Bireysel yetenek maç kazandırabilir ama savunma düzeni ve saha içi iletişim şampiyonlukları belirler.",
    points: [
      "Kısa ve net komutlar ('Bende!', 'Boşsun!', 'Değiş!') pozisyon kaybını önler.",
      "Hata yapan arkadaşa el uzatmak takım moralini anında yukarı çeker.",
      "Antrenör taktiğine maçın son saniyesine kadar sadık kalmak disiplindir.",
    ],
  },

  // 5. aylin.sezer.kultur (102)
  {
    email: "aylin.sezer.kultur@community.zigo.app", areaId: 102, palette: "violet", layout: "info_card",
    badge: "Genel Kültür • Dünya Mirası", footerDomain: "Genel Kültür",
    title: "UNESCO Dünya Mirası Listesindeki Türkiye Hazineleri",
    caption: "Anadolu toprakları, insanlık tarihinin farklı medeniyetlerine ait 20'den fazla eşsiz mirasa ev sahipliği yapıyor.",
    points: [
      "Kapadokya & Göreme: Peri bacaları ve kayaya oyulmuş yeraltı şehirleri.",
      "Efes & Bergama: Antik dönemin kütüphane, tiyatro ve şehircilik başyapıtları.",
      "Pamukkale-Hierapolis & Nemrut Dağı: Doğal travertenler ve dev heykeller.",
    ],
  },
  {
    email: "aylin.sezer.kultur@community.zigo.app", areaId: 102, palette: "amber", layout: "vs_matrix",
    badge: "Genel Kültür • Klasik Müzik", footerDomain: "Genel Kültür",
    title: "Klasik Müzikte Barok vs Romantik Dönem",
    caption: "Bach'ın matematiksel düzeninden Chopin ve Çaykovski'nin yoğun duygusallığına uzanan müzikal dönüşüm.",
    leftLabel: "BAROK DÖNEM (1600-1750)", rightLabel: "ROMANTİK DÖNEM (1820-1900)",
    rows: [
      ["Çok sesli kontrpuan ve süslü motifler", "Bireysel duygu, coşku ve ulusal ezgiler"],
      ["Klavsen ve org öne çıkan çalgılardandır", "Modern piyano ve dev senfoni orkestraları"],
      ["J.S. Bach, Vivaldi, Handel", "Chopin, Beethoven (geç), Çaykovski, Brahms"],
    ],
  },
  {
    email: "aylin.sezer.kultur@community.zigo.app", areaId: 102, palette: "emerald", layout: "fact_quiz",
    badge: "Genel Kültür • Dünya Harikaları", footerDomain: "Genel Kültür",
    boxLabel: "DÜNYA MİRASI",
    title: "Antik Dünyanın 7 Harikasından Günümüze Hangisi Kaldı?",
    caption: "Antik çağda gezginlerin listelediği 7 büyük yapıdan altısı depremler ve yangınlarla yıkılmış, yalnızca biri ayakta kalmıştır.",
    question: "Antik Dünyanın 7 Harikası arasında günümüzde hala ayakta olan tek yapı hangisidir?",
    points: [
      "Yıkılanlar: Babil'in Asma Bahçeleri, Artemis Tapınağı, Zeus Heykeli, Halikarnas Mozolesi, Rodos Heykeli, İskenderiye Feneri.",
      "Türkiye topraklarında yer alanlar: Efes Artemis Tapınağı ve Halikarnas (Bodrum) Mozolesi.",
      "MÖ 2560 civarında inşa edilen Keops (Büyük) Piramidi hala ayaktadır!",
    ],
    highlight: "Cevap: Mısır'daki Keops (Büyük) Piramidi!",
  },
  {
    email: "aylin.sezer.kultur@community.zigo.app", areaId: 102, palette: "sky", layout: "info_card",
    badge: "Genel Kültür • Geleneksel Sanatlar", footerDomain: "Genel Kültür",
    title: "Türk Süsleme Sanatları: Hat, Ebru ve Çini",
    caption: "Geleneksel sanatlarımız sabır, estetik denge ve ustadan çırağa aktarılan derin bir zanaat birikimine dayanır.",
    points: [
      "Hat Sanatı: Güzel yazı sanatıdır; kamış kalem ve is mürekkebi ile icra edilir.",
      "Ebru: Kitreli su üzerine serpilen boyaların kağıda aktarılmasıdır (her eser tektir).",
      "Çini: İznik ve Kütahya'da zirveye ulaşan sırlı seramik ve mimari süsleme sanatıdır.",
    ],
  },
  {
    email: "aylin.sezer.kultur@community.zigo.app", areaId: 102, palette: "rose", layout: "info_card",
    badge: "Genel Kültür • Sinema Tarihi", footerDomain: "Genel Kültür",
    title: "Türk Sinemasının Uluslararası Dönüm Noktaları",
    caption: "1914'ten günümüze Türk sineması, toplumsal hikayeleri evrensel sinema diliyle buluşturarak dünya festivallerinde büyük ödüller kazandı.",
    points: [
      "Susuz Yaz (1964, Metin Erksan): Berlin Film Festivali'nde Altın Ayı kazanan ilk Türk filmi.",
      "Yol (1982) ve Kış Uykusu (2014, Nuri Bilge Ceylan): Cannes'da Altın Palmiye ödülü.",
      "Selvi Boylum Al Yazmalım (1977): Sinema ve müziğin unutulmaz klasiği.",
    ],
  },

  // 6. omer.karaca.kultur (102)
  {
    email: "omer.karaca.kultur@community.zigo.app", areaId: 102, palette: "rose", layout: "fact_quiz",
    badge: "Genel Kültür • Nobel Ödülleri", footerDomain: "Genel Kültür",
    boxLabel: "BİLİM & EDEBİYAT",
    title: "Nobel Ödülleri Hangi Dallarda Verilir?",
    caption: "Alfred Nobel'in vasiyetiyle 1901'den beri verilen ödüller, insanlığa en büyük katkıyı sunan bilim insanları ve yazarları onurlandırır.",
    question: "Nobel Ödülleri toplam kaç dalda verilir ve Türkiye'den kimler bu ödülü kazanmıştır?",
    points: [
      "6 Dal: Fizik, Kimya, Tıp/Fizyoloji, Edebiyat, Barış ve Ekonomi (1968'de eklendi).",
      "Orhan Pamuk: 2006 yılında Nobel Edebiyat Ödülü'nü kazandı.",
      "Prof. Dr. Aziz Sancar: 2015 yılında DNA onarımı çalışmalarıyla Nobel Kimya Ödülü'nü aldı.",
    ],
    highlight: "Bilgi: Matematik dalında Nobel yoktur (Fields Madalyası verilir).",
  },
  {
    email: "omer.karaca.kultur@community.zigo.app", areaId: 102, palette: "indigo", layout: "vs_matrix",
    badge: "Genel Kültür • Dünya Rekorları", footerDomain: "Genel Kültür",
    title: "Dünya'nın En Yüksek ve En Derin Noktaları",
    caption: "Everest Dağı 8.848 metre yüksekliğindeyken, okyanus tabanındaki Mariana Çukuru'nun derinliği bundan bile fazladır!",
    leftLabel: "EN YÜKSEK ZİRVE (Everest)", rightLabel: "EN DERİN NOKTA (Mariana)",
    rows: [
      ["Himalayalar'da (Nepal - Çin sınırı)", "Büyük Okyanus'ta (Filipinler doğusu)"],
      ["Deniz seviyesinden 8.848 m yüksekte", "Deniz seviyesinden ~10.984 m derinde"],
      ["Tepe noktasında oksijen %33'e düşer", "Taban basıncı yüzeyin ~1.086 katıdır"],
    ],
  },
  {
    email: "omer.karaca.kultur@community.zigo.app", areaId: 102, palette: "emerald", layout: "info_card",
    badge: "Genel Kültür • Zaman & Coğrafya", footerDomain: "Genel Kültür",
    title: "Greenwich (0°) Meridyeni ve Saat Dilimleri",
    caption: "Dünya 24 saatte 360° döndüğü için her 15° boylam 1 saatlik zaman dilimine karşılık gelir; başlangıç meridyeni Londra Greenwich'ten geçer.",
    points: [
      "Türkiye UTC+3 saat dilimini kullanır (45° Doğu meridyeni baz alınır).",
      "180° boylamı Tarih Değiştirme Çizgisi'dir; doğudan batıya geçince 1 gün ileri gidilir.",
      "Ekvator'dan kutuplara gidildikçe meridyenler arası mesafe daralır ama zaman farkı hep 4 dk'dır.",
    ],
  },
  {
    email: "omer.karaca.kultur@community.zigo.app", areaId: 102, palette: "sky", layout: "info_card",
    badge: "Genel Kültür • Denizcilik Tarihi", footerDomain: "Genel Kültür",
    title: "Piri Reis Haritası ve Kitab-ı Bahriye",
    caption: "1513 tarihli Piri Reis Dünya Haritası, döneminin en gelişmiş denizcilik ve kartografya bilgilerinden yararlanılarak ceylan derisi üzerine çizilmiştir.",
    points: [
      "Amerika kıtasının doğu kıyılarını ve Atlantik adalarını şaşırtıcı doğrulukla gösterir.",
      "Kitab-ı Bahriye adlı eseri Akdeniz limanlarını, rüzgarları ve akıntıları anlatır.",
      "Harita günümüzde İstanbul Topkapı Sarayı Müzesi koleksiyonunda korunmaktadır.",
    ],
  },
  {
    email: "omer.karaca.kultur@community.zigo.app", areaId: 102, palette: "amber", layout: "info_card",
    badge: "Genel Kültür • Kültür Tarihi", footerDomain: "Genel Kültür",
    title: "Kahve ve Çayın Dünya Kültüründeki Yolculuğu",
    caption: "Bugün günlük hayatın ayrılmaz parçası olan kahve ve çayın kıtalar arası yolculuğu ticaret ve kültür tarihinin ilginç sayfalarındandır.",
    points: [
      "Kahve Etiyopya'dan Yemen'e, oradan 16. yy'da Osmanlı'ya ve Avrupa'ya yayıldı.",
      "Türk Kahvesi, pişirme tekniği ve geleneğiyle UNESCO Somut Olmayan Miras Listesi'ndedir.",
      "Çay Çin'den doğdu; Türkiye bugün dünyada kişi başı en çok çay tüketen ülkelerdendir.",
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

  const emails = [...new Set(POSTS_V2.map((p) => p.email))];
  const { data: users, error: uErr } = await supabase
    .from("users")
    .select("id, email, full_name")
    .in("email", emails);

  if (uErr) throw uErr;
  const userMap = new Map((users ?? []).map((u) => [u.email, u]));

  let created = 0;
  let skipped = 0;
  const now = Date.now();

  for (let i = 0; i < POSTS_V2.length; i += 1) {
    const item = POSTS_V2[i];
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

    const webpBuf = await renderTopicCardWebp(item, user.full_name || "Zigo Editörü");
    const storagePath = `community/topic-pack-2/${String(i + 1).padStart(3, "0")}-${slugify(item.title)}.webp`;
    const { error: upErr } = await supabase.storage
      .from("social-media")
      .upload(storagePath, webpBuf, { contentType: "image/webp", upsert: true });
    if (upErr) throw upErr;

    const { data: pubData } = supabase.storage.from("social-media").getPublicUrl(storagePath);
    const h = hashString(`${user.id}-${item.title}`);
    const tier = h % 100;
    const likes = tier < 55 ? 38 + (h % 60) : tier < 85 ? 98 + (h % 90) : 188 + (h % 135);
    const saves = Math.max(9, Math.round(likes * (0.33 + ((h % 21) / 100))));
    const shares = Math.max(3, Math.round(likes * (0.12 + (((h >> 4) % 14) / 100))));
    const comments = tier < 15 ? 0 : 1 + (h % 5);
    const createdAt = new Date(now - (i + 1) * 3 * 60 * 1000).toISOString();

    const { error: insErr } = await supabase.from("social_posts").insert({
      author_id: user.id,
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
    created += 1;
  }

  console.log(JSON.stringify({ totalTarget: POSTS_V2.length, created, skipped }));
}

main().catch((err) => {
  console.error("Failed:", err);
  process.exit(1);
});
