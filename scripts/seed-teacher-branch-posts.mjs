import crypto from "node:crypto";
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

function escapeXml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function wrapLines(text, maxChars = 42, maxLines = 4) {
  const words = String(text || "").replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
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

const BRANCH_PACKS = [
  {
    key: "ayt_mat",
    match: /TYT-AYT Matematik|AYT Matematik|Matematik/i,
    grade: "9-12. Sınıf",
    variants: [
      {
        format: "grid",
        title: "Fonksiyonlarda Bileşke ve Ters Alma Pratiği",
        caption: "(f o g)⁻¹(x) = (g⁻¹ o f⁻¹)(x) kuralını uygularken sıralamanın yer değiştirdiğini unutma.",
      },
      {
        format: "notebook",
        title: "İkinci Dereceden Eşitsizliklerde İşaret Tablosu",
        caption: "Çift katlı köklerde işaretin değişmediğini tablo başında mutlaka küçük bir sembolle işaretle.",
      },
      {
        format: "sticky",
        title: "Trigonometride Birim Çember Özdeşlikleri",
        caption: "sin²x + cos²x = 1 özdeşliğinden 1 + tan²x = sec²x formülünü saniyeler içinde türetebilirsin.",
      },
    ],
  },
  {
    key: "lgs_mat",
    match: /LGS Matematik/i,
    grade: "8. Sınıf",
    variants: [
      {
        format: "grid",
        title: "EBOB - EKOK Problemlerinde Doğru Yöntem Seçimi",
        caption: "Bütünden küçük parçalara gidiyorsan EBOB, küçük parçalardan büyük bütüne ulaşıyorsan EKOK kullan.",
      },
      {
        format: "sticky",
        title: "Kareköklü Sayılarda Tahmin Stratejisi",
        caption: "√50 sayısını tahmin ederken en yakın tam kareler olan √49 (7) ve √64 (8) aralığına bak.",
      },
      {
        format: "notebook",
        title: "Basit Olayların Olma Olasılığı Özeti",
        caption: "Olasılık değeri her zaman 0 (imkânsız) ile 1 (kesin olay) arasında yer alır.",
      },
    ],
  },
  {
    key: "geo",
    match: /Geometri|Analitik/i,
    grade: "9-12. Sınıf",
    variants: [
      {
        format: "grid",
        title: "Üçgende Benzerlik: Tales ve Kelebek Kuralı",
        caption: "Paralel doğrular gördüğün anda eşit açıları işaretle; benzerlik oranı kenar oranını doğrudan verir.",
      },
      {
        format: "notebook",
        title: "Çemberde Merkez Açı ve Çevre Açı İlişkisi",
        caption: "Aynı yayı gören merkez açı, çevre açının her zaman iki katına eşittir.",
      },
      {
        format: "sticky",
        title: "Analitik Düzlemde İki Nokta Arası Uzaklık",
        caption: "Aslında Pisagor teoreminin koordinat sistemine uygulanmış halidir: √((x₂-x₁)² + (y₂-y₁)²).",
      },
    ],
  },
  {
    key: "fizik",
    match: /Fizik/i,
    grade: "9-12. Sınıf",
    variants: [
      {
        format: "grid",
        title: "Atışlarda Yatay ve Düşey Hız Bileşenleri",
        caption: "Yatay hız sabit kalırken düşey hız yerçekimi ivmesi g ile her saniye değişir.",
      },
      {
        format: "notebook",
        title: "Elektrik Devrelerinde Seri ve Paralel Bağlama",
        caption: "Seri kollarda akım aynıdır; paralel kollarda ise potansiyel fark (gerilim) eşittir.",
      },
      {
        format: "sticky",
        title: "Optikte Küresel Aynalarda Özel Işınlar",
        caption: "Asal eksene paralel gelen ışın çukur aynada odaktan geçer, tümsek aynada uzantısı odaktan geçer.",
      },
    ],
  },
  {
    key: "kimya",
    match: /Kimya/i,
    grade: "9-12. Sınıf",
    variants: [
      {
        format: "notebook",
        title: "Mol Hesaplamalarında 3 Temel Geçiş Yolu",
        caption: "Kütle (n = m/MA), tanecik sayısı (n = N/NA) ve normal koşullarda gaz hacmi (n = V/22,4).",
      },
      {
        format: "grid",
        title: "Kimyasal Dengeyi Etkileyen Le Chatelier İlkesi",
        caption: "Sisteme dışarıdan yapılan etkiyi azaltacak yönde denge kayar; Kc ise yalnızca sıcaklıkla değişir.",
      },
      {
        format: "sticky",
        title: "Periyodik Cetvelde Atom Yarıçapı Eğilimi",
        caption: "Soldan sağa doğru atom yarıçapı genellikle küçülür, yukarıdan aşağıya doğru ise büyür.",
      },
    ],
  },
  {
    key: "bio",
    match: /Biyoloji/i,
    grade: "9-12. Sınıf",
    variants: [
      {
        format: "notebook",
        title: "Hücre Organelleri ve Temel Görevleri",
        caption: "Ribozom protein sentezler, mitokondri ATP üretir, golgi salgı ve paketlemeden sorumludur.",
      },
      {
        format: "sticky",
        title: "Genetik Şifre: DNA → mRNA → Protein Sentezi",
        caption: "Transkripsiyon çekirdekte, translasyon ise sitoplazmadaki ribozomlarda gerçekleşir.",
      },
      {
        format: "grid",
        title: "Ekosistemlerde Enerji Piramidi Kuralı",
        caption: "Üreticiden son tüketiciye doğru çıkıldıkça aktarılan enerji azalır (%10 kuralı), biyokütle azalır.",
      },
    ],
  },
  {
    key: "turkce",
    match: /Türkçe|Edebiyat/i,
    grade: "8-12. Sınıf",
    variants: [
      {
        format: "notebook",
        title: "Yazım Kurallarında En Çok Karıştırılan Bitişik-Ayrı Kelimeler",
        caption: "Her şey, bir şey, hiç kimse ayrı yazılır; birkaç, birçok, hiçbir bitişik yazılır.",
      },
      {
        format: "sticky",
        title: "Paragrafta Ana Düşünceyi Bulma İpucu",
        caption: "Genellikle ilk veya son iki cümlede yer alan 'özetleyici ve kapsayıcı' yargıya odaklan.",
      },
      {
        format: "grid",
        title: "Fiilimsiler: İsim-Fiil, Sıfat-Fiil ve Zarf-Fiil Ayırımı",
        caption: "Sıfat-fiil ekleri (-an, -ası, -mez, -ar, -dik, -ecek, -miş) kalıcı isim oluşturabilir, cümledeki görevine bak.",
      },
    ],
  },
  {
    key: "tarih",
    match: /Tarih|İnkılap/i,
    grade: "8-12. Sınıf",
    variants: [
      {
        format: "notebook",
        title: "Osmanlı Klasik Dönemi: Tımar Sisteminin İşleyişi",
        caption: "Devlet hazinesinden para çıkmadan hem tarımsal üretim sürekliliği hem de cebelü asker yetiştirilmesi sağlanmıştır.",
      },
      {
        format: "sticky",
        title: "Atatürk İlkeleri ve İnkılaplarla Eşleştirme",
        caption: "Saltanatın kaldırılması Cumhuriyetçilik ve Laiklik, Kabotaj Kanunu ise Milliyetçilik ile doğrudan ilgilidir.",
      },
      {
        format: "grid",
        title: "Milli Mücadele'de Batı Cephesi Savaşları Sırası",
        caption: "I. İnönü → II. İnönü → Kütahya-Eskişehir → Sakarya → Büyük Taarruz kronolojisini unutma.",
      },
    ],
  },
  {
    key: "cog",
    match: /Coğrafya/i,
    grade: "9-12. Sınıf",
    variants: [
      {
        format: "sticky",
        title: "İzohips (Eş Yükselti) Haritalarını Okuma Kuralları",
        caption: "İzohipslerin sıklaştığı yerlerde eğim artar, seyrekleştiği yerlerde ise arazi düzleşir.",
      },
      {
        format: "notebook",
        title: "Türkiye'de Kıyı Tipleri ve Görüldüğü Yerler",
        caption: "Enine kıyı Ege'de, boyuna kıyı Karadeniz ve Akdeniz'de, ria tipi kıyı ise İstanbul-Çanakkale boğazlarında görülür.",
      },
      {
        format: "grid",
        title: "Basınç Merkezleri ve Rüzgâr Yönü",
        caption: "Rüzgârlar her zaman Yüksek Basınçtan Alçak Basınca doğru eser; Dünya'nın dönüşüyle sapmaya uğrar.",
      },
    ],
  },
  {
    key: "ing",
    match: /İngilizce|YDT/i,
    grade: "8-12. Sınıf",
    variants: [
      {
        format: "notebook",
        title: "Present Perfect vs Simple Past Tense Farkı",
        caption: "Belirli geçmiş zaman (yesterday, in 2020) varsa Simple Past; etkisi süren veya belirsiz zaman varsa Present Perfect kullan.",
      },
      {
        format: "sticky",
        title: "YDT Okuma Parçalarında Zıtlık Bağlaçlarına Dikkat",
        caption: "'However', 'Although' ve 'Yet' bağlaçlarından sonra gelen cümle genellikle yazarın asıl vurguladığı fikri taşır.",
      },
      {
        format: "grid",
        title: "If Clauses (Koşul Cümleleri) Type 1-2-3 Özeti",
        caption: "Type 1 gerçek ihtimal, Type 2 şimdiki hayali durum, Type 3 geçmişteki gerçekleşmemiş pişmanlıkları anlatır.",
      },
    ],
  },
  {
    key: "lgs_fen",
    match: /LGS Fen/i,
    grade: "8. Sınıf",
    variants: [
      {
        format: "grid",
        title: "Mevsimlerin Oluşumu: Eksen Eğikliği Etkisi",
        caption: "Mevsimler Dünya'nın Güneş'e uzaklığından değil, 23°27' eksen eğikliği ve Güneş ışınlarının geliş açısından oluşur.",
      },
      {
        format: "sticky",
        title: "Katı, Sıvı ve Gaz Basıncını Etkileyen Faktörler",
        caption: "Sıvı basıncı derinlik (h) ve yoğunluk (d) ile doğru orantılıdır; kabın şekline bağlı değildir.",
      },
      {
        format: "notebook",
        title: "Fiziksel ve Kimyasal Değişimleri Ayırt Etme",
        caption: "Kimyasal değişimde maddenin iç yapısı değişir ve yeni madde oluşur (yanma, paslanma, mayalanma).",
      },
    ],
  },
  {
    key: "stem",
    match: /Bilişim|STEM|Kodlama/i,
    grade: "5-12. Sınıf",
    variants: [
      {
        format: "grid",
        title: "Algoritma Tasarımında Döngüler ve Koşullar",
        caption: "Tekrarlayan işleri 'for' veya 'while' döngüleriyle yazmak kodu kısaltır ve hata riskini azaltır.",
      },
      {
        format: "sticky",
        title: "Veri Yapıları: Liste (Array) vs Sözlük (Dictionary)",
        caption: "Sıralı elemanlar için liste, anahtar-değer eşleştirmesiyle hızlı arama için sözlük yapısı idealdir.",
      },
      {
        format: "notebook",
        title: "Temiz Kod Yazmanın 3 Altın Kuralı",
        caption: "Anlamlı değişken isimleri seç, uzun fonksiyonları böl ve sınır durumlarını (edge case) baştan test et.",
      },
    ],
  },
  {
    key: "felsefe",
    match: /Felsefe|Rehberlik|Psikolojik/i,
    grade: "Genel & Lise",
    variants: [
      {
        format: "sticky",
        title: "Pomodoro ile Odaklanma ve Aktif Tekrar Tekniği",
        caption: "25 dakika derin odak + 5 dakika ekran dışı mola döngüsü, zihinsel yorgunluğu azaltıp kalıcılığı artırır.",
      },
      {
        format: "notebook",
        title: "Bilgi Felsefesinde Rasyonalizm ve Empirizm Farkı",
        caption: "Rasyonalizm bilginin kaynağını akılda, empirizm ise deney ve gözlemde görür.",
      },
      {
        format: "grid",
        title: "Sınav Kaygısını Yönetmek İçin 3 Adımlı Nefes Egzersizi",
        caption: "4 saniye burundan nefes al, 4 saniye tut, 6 saniyede yavaşça ver; kalp ritmini hızla dengeler.",
      },
    ],
  },
  {
    key: "sinif",
    match: /Sınıf Öğretmeni|İlkokul/i,
    grade: "1-4. Sınıf",
    variants: [
      {
        format: "sticky",
        title: "İlkokulda Okuduğunu Anlama İçin '5N1K' Oyunu",
        caption: "Her kısa hikâyeden sonra Kim, Ne, Nerede, Ne zaman, Nasıl, Neden sorularını sormak anlamayı pekiştirir.",
      },
      {
        format: "grid",
        title: "Çarpım Tablosunu Ezberlemeden Öğrenme Yöntemi",
        caption: "Ritmik sayma ve 2'şerli/5'erli/10'arlı gruplamalarla çocuklar çarpma mantığını kalıcı öğrenir.",
      },
      {
        format: "notebook",
        title: "Günlük 15 Dakika Sesli Okuma Rutini",
        caption: "Düzenli sesli okuma telaffuzu geliştirir, kelime dağarcığını zenginleştirir ve özgüven kazandırır.",
      },
    ],
  },
];

async function renderCardWebp(format, branchLabel, title, caption, variantIdx) {
  const tLines = wrapLines(title, 32, 2);
  const cLines = wrapLines(caption, 44, 4);

  if (format === "grid") {
    const gridLines = [];
    for (let x = 0; x <= 1080; x += 36) {
      gridLines.push(`<line x1="${x}" y1="0" x2="${x}" y2="680" stroke="#e2e8f0" stroke-width="1"/>`);
    }
    for (let y = 0; y <= 680; y += 36) {
      gridLines.push(`<line x1="0" y1="${y}" x2="1080" y2="${y}" stroke="#e2e8f0" stroke-width="1"/>`);
    }
    const svg = `
      <svg width="1080" height="680" viewBox="0 0 1080 680" xmlns="http://www.w3.org/2000/svg">
        <rect width="1080" height="680" fill="#f8fafc"/>
        ${gridLines.join("")}
        <line x1="64" y1="0" x2="64" y2="680" stroke="#fca5a5" stroke-width="2.5"/>
        <rect x="96" y="48" width="380" height="42" rx="10" fill="#dbeafe"/>
        <text x="116" y="76" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="800" fill="#1d4ed8">${escapeXml(branchLabel)}</text>
        ${tLines.map((l, i) => `<text x="96" y="${152 + i * 50}" font-family="Segoe UI, Arial, sans-serif" font-size="38" font-weight="800" fill="#0f172a">${escapeXml(l)}</text>`).join("")}
        <line x1="96" y1="242" x2="984" y2="242" stroke="#94a3b8" stroke-width="2" stroke-dasharray="8 6"/>
        ${cLines.map((l, i) => `<text x="96" y="${312 + i * 52}" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="600" fill="#1e3a8a">${escapeXml(l)}</text>`).join("")}
      </svg>`;
    return sharp(Buffer.from(svg)).webp({ quality: 84 }).toBuffer();
  }

  if (format === "notebook") {
    const ruled = [];
    for (let y = 130; y <= 630; y += 54) {
      ruled.push(`<line x1="0" y1="${y}" x2="1080" y2="${y}" stroke="#cbd5e1" stroke-width="1.2"/>`);
    }
    const svg = `
      <svg width="1080" height="680" viewBox="0 0 1080 680" xmlns="http://www.w3.org/2000/svg">
        <rect width="1080" height="680" fill="#fffdf7"/>
        ${ruled.join("")}
        <line x1="84" y1="0" x2="84" y2="680" stroke="#f87171" stroke-width="2.5"/>
        <text x="108" y="82" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="800" fill="#be123c">${escapeXml(branchLabel)} · DEFTER NOTU</text>
        ${tLines.map((l, i) => `<text x="108" y="${174 + i * 54}" font-family="Georgia, Segoe UI, serif" font-size="34" font-weight="800" fill="#0f172a">${escapeXml(l)}</text>`).join("")}
        ${cLines.map((l, i) => `<text x="108" y="${336 + i * 54}" font-family="Georgia, Segoe UI, serif" font-size="26" font-weight="600" fill="#1e293b">${escapeXml(l)}</text>`).join("")}
      </svg>`;
    return sharp(Buffer.from(svg)).webp({ quality: 84 }).toBuffer();
  }

  const themes = [
    { bg: "#fef9c3", border: "#facc15", pill: "#fef08a", accent: "#854d0e" },
    { bg: "#dbeafe", border: "#60a5fa", pill: "#bfdbfe", accent: "#1e40af" },
    { bg: "#dcfce7", border: "#4ade80", pill: "#bbf7d0", accent: "#166534" },
  ];
  const th = themes[variantIdx % themes.length];
  const svg = `
    <svg width="1080" height="680" viewBox="0 0 1080 680" xmlns="http://www.w3.org/2000/svg">
      <rect width="1080" height="680" fill="#f8fafc"/>
      <rect x="84" y="64" width="912" height="552" rx="28" fill="${th.bg}" stroke="${th.border}" stroke-width="3"/>
      <rect x="132" y="112" width="360" height="42" rx="12" fill="${th.pill}"/>
      <text x="152" y="140" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="800" fill="${th.accent}">${escapeXml(branchLabel)}</text>
      ${tLines.map((l, i) => `<text x="132" y="${218 + i * 50}" font-family="Segoe UI, Arial, sans-serif" font-size="38" font-weight="800" fill="#0f172a">${escapeXml(l)}</text>`).join("")}
      ${cLines.map((l, i) => `<text x="132" y="${354 + i * 44}" font-family="Segoe UI, Arial, sans-serif" font-size="27" font-weight="600" fill="#1e293b">${escapeXml(l)}</text>`).join("")}
    </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 84 }).toBuffer();
}

function matchBranchPack(fullName, bio) {
  const haystack = `${fullName || ""} ${bio || ""}`;
  for (const pack of BRANCH_PACKS) {
    if (pack.match.test(haystack)) return pack;
  }
  return BRANCH_PACKS[0];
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

  // 1. Pre-upload 42 branch-specific visuals (14 branches x 3 formats)
  console.log("Uploading 42 branch-matched post visuals...");
  const mediaMatrix = new Map();
  for (const pack of BRANCH_PACKS) {
    const urls = [];
    for (let v = 0; v < pack.variants.length; v += 1) {
      const variant = pack.variants[v];
      const branchLabel = pack.key.toUpperCase().replace("_", " ");
      const buf = await renderCardWebp(variant.format, branchLabel, variant.title, variant.caption, v);
      const storagePath = `community/branch-pack/${pack.key}-v${v + 1}.webp`;
      const { error } = await supabase.storage
        .from("social-media")
        .upload(storagePath, buf, { contentType: "image/webp", upsert: true });
      if (error) throw error;
      urls.push(supabase.storage.from("social-media").getPublicUrl(storagePath).data.publicUrl);
    }
    mediaMatrix.set(pack.key, urls);
  }

  // 2. Query all teachers with 0 posts
  const client = new Client({
    connectionString: pgUrl,
    ssl: { rejectUnauthorized: false },
  });
  await client.connect();

  const { rows: areaRows } = await client.query("SELECT id, area_name FROM public.education_areas ORDER BY id");
  const areaIds = areaRows.map((r) => r.id);
  const defaultAreaId = areaIds[0] ?? 1;

  const { rows: missingTeachers } = await client.query(
    `SELECT u.id, u.full_name, u.bio
     FROM public.users u
     WHERE u.role = 'teacher'
       AND NOT EXISTS (
         SELECT 1 FROM public.social_posts sp WHERE sp.author_id = u.id
       )
     ORDER BY u.id`,
  );

  console.log(`Found ${missingTeachers.length} teachers without posts. Inserting in batches...`);

  const batchSize = 500;
  const now = Date.now();
  let inserted = 0;

  for (let offset = 0; offset < missingTeachers.length; offset += batchSize) {
    const chunk = missingTeachers.slice(offset, offset + batchSize);
    const values = [];
    const params = [];

    for (let j = 0; j < chunk.length; j += 1) {
      const teacher = chunk[j];
      const idx = offset + j;
      const pack = matchBranchPack(teacher.full_name, teacher.bio);
      const variantIdx = idx % pack.variants.length;
      const variant = pack.variants[variantIdx];
      const mediaUrl = mediaMatrix.get(pack.key)[variantIdx];

      const h = crypto.createHash("md5").update(teacher.id).digest().readUInt32BE(0);
      const likes = 18 + (h % 95);
      const saves = Math.max(4, Math.round(likes * 0.35));
      const shares = Math.max(1, Math.round(likes * 0.12));
      const comments = h % 5;
      // Stagger timestamps over past 7 days so feed stays natural
      const createdAt = new Date(now - ((idx % 10080) + 60) * 60 * 1000).toISOString();

      const matchedArea =
        areaRows.find((a) => pack.match.test(a.area_name || ""))?.id ??
        areaIds[idx % areaIds.length] ??
        defaultAreaId;

      const b = params.length;
      values.push(
        `($${b + 1}::uuid, $${b + 2}::int, $${b + 3}, $${b + 4}, $${b + 5}, 'image', false, true, false, 'all', $${b + 6}, $${b + 7}::int, $${b + 8}::int, $${b + 9}::int, $${b + 10}::int, $${b + 11}::timestamptz)`,
      );
      params.push(
        teacher.id,
        matchedArea,
        variant.title,
        variant.caption,
        mediaUrl,
        pack.grade,
        likes,
        saves,
        shares,
        comments,
        createdAt,
      );
    }

    const res = await client.query(
      `INSERT INTO public.social_posts (author_id, area_id, title, caption, media_url, media_type, is_reel, is_discoverable, followers_only, target_audience, target_grade, likes_count, saves_count, shares_count, comments_count, created_at)
       VALUES ${values.join(",")}`,
      params,
    );
    inserted += res.rowCount ?? 0;
  }

  const { rows: verifyRows } = await client.query(
    `SELECT
       (SELECT count(*)::int FROM public.users WHERE role = 'teacher') AS total_teachers,
       (SELECT count(*)::int FROM public.users u WHERE u.role = 'teacher' AND NOT EXISTS (SELECT 1 FROM public.social_posts sp WHERE sp.author_id = u.id)) AS teachers_without_posts`,
  );

  await client.end();

  console.log(
    JSON.stringify({
      targeted: missingTeachers.length,
      inserted,
      totalTeachers: verifyRows[0]?.total_teachers ?? 0,
      teachersWithoutPosts: verifyRows[0]?.teachers_without_posts ?? -1,
    }),
  );
}

main().catch((err) => {
  console.error("Failed:", err);
  process.exit(1);
});
