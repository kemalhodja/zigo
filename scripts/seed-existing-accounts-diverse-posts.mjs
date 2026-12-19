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

const ARTIFACT_DIR =
  "C:/Users/VICTUS/.gemini/antigravity/brain/73a8af34-6d91-4364-9227-6486a9b6a5f4";

async function renderGridSolutionWebp({ header, problem, steps, answer }) {
  const gridLines = [];
  for (let x = 0; x <= 1080; x += 36) {
    gridLines.push(`<line x1="${x}" y1="0" x2="${x}" y2="760" stroke="#e2e8f0" stroke-width="1"/>`);
  }
  for (let y = 0; y <= 760; y += 36) {
    gridLines.push(`<line x1="0" y1="${y}" x2="1080" y2="${y}" stroke="#e2e8f0" stroke-width="1"/>`);
  }
  const stepsSvg = steps
    .map(
      (s, i) =>
        `<text x="84" y="${330 + i * 68}" font-family="Segoe UI, Arial, sans-serif" font-size="30" font-weight="600" fill="#1e3a8a">${escapeXml(s)}</text>`,
    )
    .join("");

  const svg = `
    <svg width="1080" height="760" viewBox="0 0 1080 760" xmlns="http://www.w3.org/2000/svg">
      <rect width="1080" height="760" fill="#f8fafc"/>
      ${gridLines.join("")}
      <line x1="60" y1="0" x2="60" y2="760" stroke="#fca5a5" stroke-width="2"/>
      <rect x="84" y="42" width="340" height="44" rx="10" fill="#dbeafe"/>
      <text x="102" y="71" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="800" fill="#1d4ed8">${escapeXml(header)}</text>
      <text x="84" y="150" font-family="Segoe UI, Arial, sans-serif" font-size="31" font-weight="800" fill="#0f172a">${escapeXml(problem)}</text>
      <line x1="84" y1="185" x2="996" y2="185" stroke="#94a3b8" stroke-width="2" stroke-dasharray="8 6"/>
      <text x="84" y="245" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="800" fill="#dc2626">Çözüm Adımları:</text>
      ${stepsSvg}
      <rect x="84" y="610" width="912" height="84" rx="16" fill="#ecfdf5" stroke="#10b981" stroke-width="2.5"/>
      <text x="112" y="662" font-family="Segoe UI, Arial, sans-serif" font-size="30" font-weight="800" fill="#047857">${escapeXml(answer)}</text>
    </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 88 }).toBuffer();
}

async function renderNotebookWebp({ tag, heading, lines, note }) {
  const ruled = [];
  for (let y = 130; y <= 700; y += 56) {
    ruled.push(`<line x1="0" y1="${y}" x2="1080" y2="${y}" stroke="#cbd5e1" stroke-width="1.2"/>`);
  }
  const body = lines
    .map(
      (line, idx) =>
        `<text x="108" y="${232 + idx * 56}" font-family="Georgia, Segoe UI, serif" font-size="28" font-weight="600" fill="#1e293b">${escapeXml(line)}</text>`,
    )
    .join("");

  const svg = `
    <svg width="1080" height="760" viewBox="0 0 1080 760" xmlns="http://www.w3.org/2000/svg">
      <rect width="1080" height="760" fill="#fffdf7"/>
      ${ruled.join("")}
      <line x1="84" y1="0" x2="84" y2="760" stroke="#f87171" stroke-width="2.5"/>
      <text x="108" y="82" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="800" fill="#be123c">${escapeXml(tag)}</text>
      <text x="108" y="122" font-family="Georgia, Segoe UI, serif" font-size="36" font-weight="800" fill="#0f172a">${escapeXml(heading)}</text>
      ${body}
      <rect x="108" y="618" width="880" height="76" rx="12" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/>
      <text x="132" y="665" font-family="Segoe UI, Arial, sans-serif" font-size="25" font-weight="700" fill="#92400e">${escapeXml(note)}</text>
    </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 88 }).toBuffer();
}

const EXISTING_ACCOUNT_POSTS = [
  // Format 1: Text-only posts
  {
    email: "burcu.yilmaz.spor@community.zigo.app",
    areaId: 101,
    format: "text_only",
    title: "Masa Başında Uzun Süre Ders Çalışanlar İçin 3 Dakikalık Esneme",
    caption:
      "Her 50 dakikalık bloktan sonra 3 dakika ayağa kalkıp omuz ve boyun esnetmesi yapmak hem odak süresini uzatır hem de bel ağrısını önler. Bugün bir mola bloğunda mutlaka dene!",
  },
  {
    email: "emre.demir.spor@community.zigo.app",
    areaId: 101,
    format: "text_only",
    title: "Sınav Sabahı Beslenme ve Su Tüketimi Nasıl Olmalı?",
    caption:
      "Sınavdan hemen önce ağır şekerli gıdalar tüketmek kan şekerini hızla yükseltip düşürür ve dikkat dağınıklığı yapar. Dengeli protein + tam tahıl + yeterli su en güvenli tercihtir.",
  },
  {
    email: "kerem.arslan.gundem@community.zigo.app",
    areaId: 100,
    format: "text_only",
    title: "Gündem Okuryazarlığı: Bir Haberin Kaynağını 30 Saniyede Doğrulama",
    caption:
      "1) Başlıktaki iddianın birincil kaynağı var mı?\n2) Tarih ve yer bilgisi güncel mi?\n3) Başka güvenilir kaynaklar da aynı bilgiyi doğruluyor mu?\n\nSosyal medyada gördüğün her başlığı paylaşmadan önce bu 3 soruyu sor.",
  },
  {
    email: "caner.ozkan.fizik@community.zigo.app",
    areaId: 2,
    format: "text_only",
    title: "Fizik Mini Soru: Buz Erirken Suyun Yüksekliği Değişir mi?",
    caption:
      "Su dolu bir bardağın içinde yüzen bir buz parçası tamamen eridiğinde kaptaki su seviyesi:\nA) Artar\nB) Azalır\nC) Değişmez\n\nCevabını Arşimet prensibiyle birlikte yorumlarda yaz!",
  },

  // Format 2: Real photographic posts from artifacts
  {
    email: "burak.ertas.kimya@community.zigo.app",
    areaId: 2,
    format: "photo",
    photoFile: "science_lab_1797198931352.jpg",
    title: "Kimya Laboratuvarında Çözelti Hazırlama ve Molarite",
    caption:
      "Molarite (M = n / V) hesabında hacmi her zaman litre cinsinden almayı unutmayın. Laboratuvar deneylerinde cam balon joje kullanımı hassas hacim ölçümü için kritik önem taşır.",
  },
  {
    email: "elif.karahan.mat@community.zigo.app",
    areaId: 1,
    format: "photo",
    photoFile: "math_desk_1797198935972.jpg",
    title: "Matematik Çalışma Masası: Yanlış Defteri Tutmanın Gücü",
    caption:
      "Çözemediğin soruları kesip tek bir deftere yapıştır ve 1 hafta sonra çözüme bakmadan tekrar çözmeyi dene. Net artışını en hızlı sağlayan yöntem budur.",
  },
  {
    email: "selin.tunc.bio@community.zigo.app",
    areaId: 2,
    format: "photo",
    photoFile: "biology_microscope_1797201255704.jpg",
    title: "Mikroskop Altında Hücre İncelemesi: Bitki vs Hayvan Hücresi",
    caption:
      "Bitki hücrelerinde köşeli hücre çeperi ve kloroplastlar net biçimde seçilirken, hayvan hücreleri daha esnek zara sahiptir.",
  },
  {
    email: "aylin.sezer.kultur@community.zigo.app",
    areaId: 102,
    format: "photo",
    photoFile: "books_study_1797198937937.jpg",
    title: "Okuma Alışkanlığı Paragraf Netlerini Nasıl Etkiler?",
    caption:
      "Günde 20 sayfa nitelikli kurgu dışı veya edebiyat okumak, uzun TYT paragraf metinlerinde okuma hızını ve ana fikir yakalama becerisini belirgin biçimde artırır.",
  },
  {
    email: "deniz.korkmaz.haber@community.zigo.app",
    areaId: 100,
    format: "photo",
    photoFile: "coding_stem_1797198937227.jpg",
    title: "STEM ve Yapay Zekâ Okuryazarlığı Neden Erken Başlamalı?",
    caption:
      "Algoritmik düşünme yalnızca yazılım geliştiriciler için değil; veri yorumlama ve problem çözme becerisi açısından her alandaki öğrenciler için temel bir yetkinlik haline geldi.",
  },

  // Format 3: Grid solution / whiteboard style
  {
    email: "elif.karahan.mat@community.zigo.app",
    areaId: 1,
    format: "grid_solution",
    title: "Logaritma Özellikleri: Taban Değiştirme Pratik Örneği",
    caption:
      "Farklı tabanlardaki logaritma ifadelerini çarparken taban değiştirme kuralı ifadeyi saniyeler içinde sadeleştirir.",
    header: "AYT MATEMATİK • LOGARİTMA",
    problem: "log₂(3) · log₃(5) · log₅(16) işleminin sonucu kaçtır?",
    steps: [
      "1) Taban değiştirme ile kesir olarak yaz:",
      "   (ln 3 / ln 2) · (ln 5 / ln 3) · (ln 16 / ln 5)",
      "2) Çapraz sadeleştirme: ln 16 / ln 2 = log₂(16) = log₂(2⁴)",
    ],
    answer: "Sonuç: 4",
  },
  {
    email: "caner.ozkan.fizik@community.zigo.app",
    areaId: 2,
    format: "grid_solution",
    title: "Newton'un İkinci Yasası: Eğik Düzlemde İvme",
    caption:
      "Sürtünmesiz eğik düzlemde cismin ivmesi kütlesine bağlı değildir; yalnızca yerçekimi ivmesi ve eğim açısının sinüsüne bağlıdır.",
    header: "AYT FİZİK • DİNAMİK",
    problem: "30° eğimli sürtünmesiz düzlemde serbest bırakılan cismin ivmesi kaç m/s²'dir? (g=10)",
    steps: [
      "1) Hareket ettiren net kuvvet: F_net = m · g · sin(30°)",
      "2) F_net = m · a  →  m · g · sin(30°) = m · a",
      "3) Kütleler sadeleşir: a = 10 · (1/2)",
    ],
    answer: "Sonuç: a = 5 m/s²",
  },

  // Format 4: Warm cream notebook paper
  {
    email: "zeynep.aksoy.tr@community.zigo.app",
    areaId: 3,
    format: "notebook",
    title: "Cümlenin Ögeleri: Yüklemi Doğru Bulmanın 4 Kuralı",
    caption:
      "Cümlenin ögelerini çözerken en sık yapılan hata tamlamaları ve birleşik fiilleri bölmektir. Kısa defter özetiyle kontrol et.",
    tag: "TYT TÜRKÇE • DEFTER NOTU",
    heading: "Ögeleri Ayırırken Dikkat!",
    lines: [
      "• Önce Yüklem, sonra Özne, ardından diğer ögeler bulunur.",
      "• Deyimler, isim ve sıfat tamlamaları ASLA bölünmez.",
      "• 'Etmek, olmak, kılmak' birleşik fiilleri tek yüklemdir.",
      "• Tüm sorular mutlaka Yükleme sorulur.",
      "• Ara sözler cümle dışı unsur olabilir, dikkat et.",
    ],
    note: "İpucu: Özne bulunurken 'Ne?' sorusu ile Belirtisiz Nesneyi karıştırmamak için önce Özne'yi bul!",
  },
  {
    email: "omer.karaca.kultur@community.zigo.app",
    areaId: 102,
    format: "notebook",
    title: "Dünya Mirası: Türkiye'deki UNESCO Alanlarından 5 Örnek",
    caption:
      "Genel kültür ve coğrafya sorularında sıkça karşımıza çıkan UNESCO Dünya Mirası alanlarını tek sayfada topladım.",
    tag: "GENEL KÜLTÜR • DEFTER NOTU",
    heading: "Türkiye'den UNESCO Mirasları",
    lines: [
      "• Göbeklitepe (Şanlıurfa) — Bilinen en eski tapınak kompleksi",
      "• Kapadokya ve Göreme (Nevşehir) — Doğal & kültürel miras",
      "• Pamukkale-Hierapolis (Denizli) — Travertenler & antik kent",
      "• Nemrut Dağı (Adıyaman) — Kommagene Krallığı anıtları",
      "• Efes Antik Kenti (İzmir) — Artemis Tapınağı ve Celsus",
    ],
    note: "Not: Türkiye'nin UNESCO Dünya Mirası Listesi'nde 21 alanı bulunmaktadır.",
  },

  // Format 5: External Link Resource Posts
  {
    email: "deniz.korkmaz.haber@community.zigo.app",
    areaId: 100,
    format: "external_link",
    title: "TDK Güncel Türkçe Sözlük ve Yazım Kılavuzu Hızlı Başvuru",
    caption:
      "Şüphede kaldığınız tüm birleşik kelimeler ve yazım kuralları için resmi TDK sözlük ve yazım kılavuzu bağlantısı.",
    externalUrl: "https://sozluk.gov.tr",
  },
  {
    email: "aylin.sezer.kultur@community.zigo.app",
    areaId: 102,
    format: "external_link",
    title: "EBA Akademik Destek ve Konu Anlatım Arşivi",
    caption:
      "Müfredatla birebir uyumlu ücretsiz konu anlatımları ve etkileşimli alıştırmalar için resmi EBA portalı.",
    externalUrl: "https://www.eba.gov.tr",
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

  const emails = [...new Set(EXISTING_ACCOUNT_POSTS.map((p) => p.email))];
  const { data: users, error: uErr } = await supabase
    .from("users")
    .select("id, email, full_name")
    .in("email", emails);

  if (uErr) throw uErr;
  const userMap = new Map((users ?? []).map((u) => [u.email.toLowerCase(), u]));

  let created = 0;
  let skipped = 0;
  const now = Date.now();

  for (let i = 0; i < EXISTING_ACCOUNT_POSTS.length; i += 1) {
    const item = EXISTING_ACCOUNT_POSTS[i];
    const user = userMap.get(item.email.toLowerCase());
    if (!user) {
      console.warn("Existing account not found:", item.email);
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

    let mediaUrl = null;
    const mediaType = "image";

    if (item.format === "photo" && item.photoFile) {
      const fullImg = path.join(ARTIFACT_DIR, item.photoFile);
      if (fs.existsSync(fullImg)) {
        const webpBuf = await sharp(fullImg)
          .resize({ width: 1080, withoutEnlargement: true })
          .webp({ quality: 86 })
          .toBuffer();
        const storagePath = `community/existing-diverse/${String(i + 1).padStart(3, "0")}-${slugify(item.title)}.webp`;
        const { error: upErr } = await supabase.storage
          .from("social-media")
          .upload(storagePath, webpBuf, { contentType: "image/webp", upsert: true });
        if (upErr) throw upErr;
        mediaUrl = supabase.storage.from("social-media").getPublicUrl(storagePath).data.publicUrl;
      }
    } else if (item.format === "grid_solution") {
      const webpBuf = await renderGridSolutionWebp(item);
      const storagePath = `community/existing-diverse/${String(i + 1).padStart(3, "0")}-${slugify(item.title)}.webp`;
      const { error: upErr } = await supabase.storage
        .from("social-media")
        .upload(storagePath, webpBuf, { contentType: "image/webp", upsert: true });
      if (upErr) throw upErr;
      mediaUrl = supabase.storage.from("social-media").getPublicUrl(storagePath).data.publicUrl;
    } else if (item.format === "notebook") {
      const webpBuf = await renderNotebookWebp(item);
      const storagePath = `community/existing-diverse/${String(i + 1).padStart(3, "0")}-${slugify(item.title)}.webp`;
      const { error: upErr } = await supabase.storage
        .from("social-media")
        .upload(storagePath, webpBuf, { contentType: "image/webp", upsert: true });
      if (upErr) throw upErr;
      mediaUrl = supabase.storage.from("social-media").getPublicUrl(storagePath).data.publicUrl;
    }

    const h = hashString(`${user.id}-${item.title}`);
    const likes = 35 + (h % 130);
    const saves = Math.max(7, Math.round(likes * 0.34));
    const shares = Math.max(2, Math.round(likes * 0.13));
    const comments = 1 + (h % 5);
    const createdAt = new Date(now - (i + 1) * 4 * 60 * 1000).toISOString();

    const { error: insErr } = await supabase.from("social_posts").insert({
      author_id: user.id,
      area_id: item.areaId,
      title: item.title,
      caption: item.caption,
      media_url: mediaUrl,
      media_type: mediaType,
      external_url: item.externalUrl ?? null,
      is_reel: false,
      is_discoverable: true,
      followers_only: false,
      target_audience: "all",
      target_grade: "Genel & Lise",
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

  console.log(
    JSON.stringify({
      accountsFound: userMap.size,
      postsTarget: EXISTING_ACCOUNT_POSTS.length,
      created,
      skipped,
    }),
  );
}

main().catch((err) => {
  console.error("Failed:", err);
  process.exit(1);
});
