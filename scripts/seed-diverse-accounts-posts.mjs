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

const ACCOUNTS = [
  {
    key: "burak_mat",
    email: "matematik.atolyesi@zigo.edu.tr",
    fullName: "Burak Hoca • Matematik Atölyesi",
    role: "teacher",
    city: "İstanbul",
    district: "Kadıköy",
    bio: "TYT-AYT Matematik & Geometri. Kareli kağıtta adım adım soru çözümleri.",
    areaId: 1,
    bg: "#1d4ed8",
  },
  {
    key: "selin_fen",
    email: "fen.laboratuvari@zigo.edu.tr",
    fullName: "Dr. Selin Kaya • Fen & Fizik",
    role: "teacher",
    city: "Ankara",
    district: "Çankaya",
    bio: "Fizik, optik ve deney temelli fen anlatımları.",
    areaId: 2,
    bg: "#047857",
  },
  {
    key: "zeynep_edebiyat",
    email: "edebiyat.notlari@zigo.edu.tr",
    fullName: "Zeynep Demir • Edebiyat & Türkçe",
    role: "teacher",
    city: "İzmir",
    district: "Bornova",
    bio: "Paragraf taktikleri, dil bilgisi ve defter özetleri.",
    areaId: 3,
    bg: "#be123c",
  },
  {
    key: "merak_bilim",
    email: "bilim.dergisi@zigo.edu.tr",
    fullName: "Merak Bilim Dergisi",
    role: "teacher",
    city: "İstanbul",
    district: "Beşiktaş",
    bio: "Popüler bilim, teknoloji ve doğa keşifleri.",
    areaId: 102,
    bg: "#6d28d9",
  },
  {
    key: "atlas_kocluk",
    email: "yks.kocluk@zigo.edu.tr",
    fullName: "Atlas Akademi Koçluk",
    role: "teacher",
    city: "Bursa",
    district: "Nilüfer",
    bio: "Haftalık çalışma planları, deneme analizi ve verimli ders stratejileri.",
    areaId: 101,
    bg: "#b45309",
  },
  {
    key: "tarih_kulubu",
    email: "tarih.haritasi@zigo.edu.tr",
    fullName: "Tarih & Coğrafya Kulübü",
    role: "teacher",
    city: "Eskişehir",
    district: "Tepebaşı",
    bio: "Haritalarla tarih, dünya coğrafyası ve genel kültür notları.",
    areaId: 4,
    bg: "#0369a1",
  },
];

async function renderAvatarWebp(fullName, bg) {
  const parts = fullName.trim().split(/\s+/);
  const initials = ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase();
  const svg = `
    <svg width="256" height="256" viewBox="0 0 256 256" xmlns="http://www.w3.org/2000/svg">
      <rect width="256" height="256" rx="128" fill="${bg}" />
      <text x="128" y="146" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="88" font-weight="800" fill="#ffffff">${escapeXml(initials)}</text>
    </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 88 }).toBuffer();
}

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
      <rect x="84" y="42" width="320" height="44" rx="10" fill="#dbeafe"/>
      <text x="102" y="71" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="800" fill="#1d4ed8">${escapeXml(header)}</text>
      <text x="84" y="150" font-family="Segoe UI, Arial, sans-serif" font-size="32" font-weight="800" fill="#0f172a">${escapeXml(problem)}</text>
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

const DIVERSE_POSTS = [
  // Format A: Text-only posts (no image!)
  {
    accountKey: "atlas_kocluk",
    areaId: 101,
    format: "text_only",
    title: "Deneme Sınavı Sonrası Yapılan En Büyük 3 Hata",
    caption:
      "1) Sadece net sayısına bakıp yanlışların nedenini yazmamak.\n2) Boş bırakılan soruyu 'zaten zordu' deyip geçmek.\n3) Süre yetiştiremediğin dersi tespit edip branş denemesi eklememek.\n\nBugün çözdüğün her deneme için kendine 'En çok nerede zaman kaybettim?' sorusunu mutlaka sor.",
  },
  {
    accountKey: "zeynep_edebiyat",
    areaId: 3,
    format: "text_only",
    title: "Mini Türkçe Testi: Hangisinde Yazım Yanlışı Vardır?",
    caption:
      "A) Herkes bu konuda aynı fikirdeydi.\nB) Birkaç gün içinde sonuçlar açıklanacak.\nC) Bu kitapta ki örnekler çok açıklayıcı.\nD) Hiçbir öğrenci soruyu boş bırakmadı.\n\nCevabını ve nedenini yorumlara yaz, bakalım kimler ilk seferde doğru buluyor!",
  },
  {
    accountKey: "burak_mat",
    areaId: 1,
    format: "text_only",
    title: "TYT Matematikte Hız Kazanmanın Altın Kuralı",
    caption:
      "Problem sorularını okurken cümlenin tamamını bitirmeden denklem kurmaya çalışma. İlk okumada sadece 'Ne veriliyor, ne isteniyor?' notunu al; ikinci okumada bilinmeyeni x seç. Bu küçük alışkanlık işlem hatasını %40 azaltır.",
  },
  {
    accountKey: "selin_fen",
    areaId: 2,
    format: "text_only",
    title: "Günün Fizik Sorusu: Asansör Yukarı Hızlanırken Ağırlık",
    caption:
      "Asansör yukarı yönde hızlanırken içindeki baskülün gösterdiği değer gerçek ağırlığından BÜYÜK mü olur KÜÇÜK mü? İpucu: Eylemsizlik kuvveti hareket yönüne ters etki eder. Yorumlarda kısa açıklamasıyla paylaş!",
  },

  // Format B: Real photographic posts from artifacts
  {
    accountKey: "selin_fen",
    areaId: 2,
    format: "photo",
    photoFile: "physics_optics_1797201281983.jpg",
    title: "Optik Deneyi: Prizmada Işığın Kırılması ve Renk Tayfı",
    caption:
      "Beyaz ışık prizmadan geçerken en az kırmızı, en çok mor ışık kırılır. Dalga boyu küçüldükçe kırılma indisinin arttığını deney masasında net biçimde gözlemleyebilirsiniz.",
  },
  {
    accountKey: "merak_bilim",
    areaId: 102,
    format: "photo",
    photoFile: "chemistry_lab_1797201253239.jpg",
    title: "Asit-Baz Titrasyonunda Dönüm Noktası Nasıl Anlaşılır?",
    caption:
      "Fenolftalein indikatörü asidik ortamda renksizken bazik ortama geçildiği anda açık pembe renge döner. Laboratuvarda kalıcı ilk pembe tonu gördüğünüz an büret musluğunu kapatmalısınız.",
  },
  {
    accountKey: "tarih_kulubu",
    areaId: 4,
    format: "photo",
    photoFile: "history_map_1797201256162.jpg",
    title: "Harita Üzerinden Tarih Çalışmanın Hafızaya Etkisi",
    caption:
      "Sadece olay tarihlerini ezberlemek yerine harita üzerinde güzergâhları ve sınır değişimlerini işaretlemek, görsel hafızayı devreye sokarak kalıcılığı iki katına çıkarır.",
  },
  {
    accountKey: "atlas_kocluk",
    areaId: 101,
    format: "photo",
    photoFile: "kpss_study_planner_jpg_1797208821049.jpg",
    title: "Haftalık Çalışma Planlayıcısı Nasıl Sade Tutulmalı?",
    caption:
      "Günü 10 farklı maddeyle doldurmak yerine her gün için 1 ana konu + 1 soru çözüm hedefi + 20 dakika tekrar bloğu yaz. Tamamlanan her kutucuk motivasyonunu diri tutar.",
  },

  // Format C: Math grid paper / whiteboard solutions
  {
    accountKey: "burak_mat",
    areaId: 1,
    format: "grid_solution",
    title: "2. Dereceden Denklem: Kökler Toplamı ve Çarpımı Pratiği",
    caption:
      "Denklemin köklerini tek tek diskriminantla bulmadan x₁ + x₂ = -b/a ve x₁ · x₂ = c/a formülleriyle 15 saniyede çözüme ulaşabilirsiniz.",
    header: "TYT-AYT MATEMATİK • KÖKLER",
    problem: "2x² - 8x + 6 = 0 denkleminin kökleri x₁ ve x₂ ise (1/x₁ + 1/x₂) kaçtır?",
    steps: [
      "1) Payda eşitle: (x₁ + x₂) / (x₁ · x₂)",
      "2) Kökler toplamı: x₁ + x₂ = -(-8) / 2 = 4",
      "3) Kökler çarpımı: x₁ · x₂ = 6 / 2 = 3",
    ],
    answer: "Sonuç: 1/x₁ + 1/x₂ = 4 / 3",
  },
  {
    accountKey: "burak_mat",
    areaId: 1,
    format: "grid_solution",
    title: "Dik Üçgende 30°-60°-90° Özel Üçgen Kuralı",
    caption:
      "Geometri sorularının yarısında karşına çıkan 30-60-90 üçgenini karıştırmamak için 30°'nin karşısına 'k' yazıp diğer kenarları türet.",
    header: "GEOMETRİ • ÖZEL ÜÇGENLER",
    problem: "Hipotenüsü 12 cm olan 30°-60°-90° dik üçgeninin alanı kaç cm²'dir?",
    steps: [
      "1) 90° karşısı = 2k = 12  →  k = 6 cm (30° karşısı)",
      "2) 60° karşısı = k√3 = 6√3 cm",
      "3) Dik üçgen alanı = (taban × yükseklik) / 2 = (6 × 6√3) / 2",
    ],
    answer: "Sonuç: Alan = 18√3 cm²",
  },
  {
    accountKey: "burak_mat",
    areaId: 1,
    format: "grid_solution",
    title: "Parabolün Tepe Noktası T(r, k) Nasıl Bulunur?",
    caption:
      "Parabolün alabileceği en küçük veya en büyük değer sorulduğunda doğrudan tepe noktasının k değerini hesaplamak yeterlidir.",
    header: "AYT MATEMATİK • PARABOL",
    problem: "f(x) = x² - 6x + 14 parabolünün alabileceği en küçük değer kaçtır?",
    steps: [
      "1) Kollar yukarı (a = 1 > 0), en küçük değer tepe noktasındadır.",
      "2) r = -b / (2a) = -(-6) / 2 = 3",
      "3) k = f(3) = 3² - 6(3) + 14 = 9 - 18 + 14",
    ],
    answer: "Sonuç: En küçük değer k = 5",
  },

  // Format D: Warm cream notebook paper
  {
    accountKey: "zeynep_edebiyat",
    areaId: 3,
    format: "notebook",
    title: "Divan Edebiyatı: Gazel ve Kaside Arasındaki 4 Temel Fark",
    caption:
      "Edebiyat denemelerinde en çok karıştırılan iki nazım biçimini defter özetinde tek bakışta karşılaştırdım.",
    tag: "AYT EDEBİYAT • DEFTER NOTU",
    heading: "Gazel vs Kaside (Hızlı Özet)",
    lines: [
      "• Gazel: Aşk, şarap, tabiat; 5-15 beyit arasıdır.",
      "• Kaside: Din ve devlet büyüklerini övgü; 33-99 beyittir.",
      "• Gazelin en güzel beytine 'Beytü'l-Gazel' denir.",
      "• Kasidenin en güzel beytine 'Beytü'l-Kasid' denir.",
      "• İkisi de aa, ba, ca, da... biçiminde kafiyelenir.",
    ],
    note: "İpucu: Şairin mahlasının geçtiği beyit ikisinde de Makta (son) beyittir.",
  },
  {
    accountKey: "selin_fen",
    areaId: 2,
    format: "notebook",
    title: "Biyoloji Defter Özeti: Mitoz ve Mayoz Bölünme",
    caption:
      "Kromozom sayısı ne zaman sabit kalır, ne zaman yarıya iner? Sınav öncesi son tekrar notu.",
    tag: "TYT BİYOLOJİ • DEFTER NOTU",
    heading: "Mitoz ve Mayoz Karşılaştırması",
    lines: [
      "• Mitoz: 2n → 2n (kromozom sayısı değişmez, 2 hücre).",
      "• Mayoz: 2n → n (kromozom sayısı yarıya iner, 4 hücre).",
      "• Krossing-over (parça değişimi) yalnızca Mayoz-I'de görülür.",
      "• Mitozda kalıtsal çeşitlilik yoktur (mutasyon hariç).",
      "• Mayoz üreme ana hücrelerinde gerçekleşir.",
    ],
    note: "Unutma: DNA replikasyonu (interfaz) ikisinde de yalnızca 1 kez gerçekleşir.",
  },

  // Format E: External Link Resource Posts
  {
    accountKey: "merak_bilim",
    areaId: 102,
    format: "external_link",
    title: "TÜBİTAK Bilim Genç: Kara Deliklerin Fotoğrafı Nasıl Çekildi?",
    caption:
      "Dünya çapındaki teleskopların birleşerek tek bir sanal teleskop gibi nasıl çalıştığını anlatan harika bir görsel dosya.",
    externalUrl: "https://bilimgenc.tubitak.gov.tr",
  },
  {
    accountKey: "tarih_kulubu",
    areaId: 4,
    format: "external_link",
    title: "Khan Academy Türkçe: Sanayi Devrimi ve Modern Dünyanın Doğuşu",
    caption:
      "18. yüzyıl İngiltere'sinden başlayarak üretimi ve toplumsal yaşamı kökten değiştiren süreci anlatan kapsamlı ders kaynağı.",
    externalUrl: "https://tr.khanacademy.org",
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

  const { data: authListData, error: authListErr } = await supabase.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (authListErr) throw authListErr;
  const authByEmail = new Map(
    (authListData?.users ?? []).map((u) => [String(u.email || "").toLowerCase(), u]),
  );

  const accountIds = new Map();
  let accountsCreated = 0;

  for (const acc of ACCOUNTS) {
    const email = acc.email.toLowerCase();
    let userId = authByEmail.get(email)?.id;

    if (!userId) {
      const password = `Zigo#${crypto.randomBytes(8).toString("hex")}`;
      const { data: createdUser, error: createErr } = await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: acc.fullName,
          role: acc.role,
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

    const avatarBuf = await renderAvatarWebp(acc.fullName, acc.bg);
    const avatarPath = `community/diverse-${acc.key}.webp`;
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
        role: acc.role,
        city: acc.city,
        district: acc.district,
        bio: acc.bio,
        avatar_url: avPub.publicUrl,
        is_verified: true,
        is_premium: true,
        is_private: false,
        role_selection_completed: true,
        account_status: "active",
        reputation_score: 94,
        level: 7,
        total_points: 2650,
      },
      { onConflict: "id" },
    );
    if (upsertUserErr) throw upsertUserErr;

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

  for (let i = 0; i < DIVERSE_POSTS.length; i += 1) {
    const item = DIVERSE_POSTS[i];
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

    let mediaUrl = null;
    let mediaType = "image";

    if (item.format === "photo" && item.photoFile) {
      const fullImg = path.join(ARTIFACT_DIR, item.photoFile);
      if (fs.existsSync(fullImg)) {
        const webpBuf = await sharp(fullImg).resize({ width: 1080, withoutEnlargement: true }).webp({ quality: 86 }).toBuffer();
        const storagePath = `community/diverse-pack/${String(i + 1).padStart(3, "0")}-${slugify(item.title)}.webp`;
        const { error: upErr } = await supabase.storage
          .from("social-media")
          .upload(storagePath, webpBuf, { contentType: "image/webp", upsert: true });
        if (upErr) throw upErr;
        mediaUrl = supabase.storage.from("social-media").getPublicUrl(storagePath).data.publicUrl;
        mediaType = "image";
      }
    } else if (item.format === "grid_solution") {
      const webpBuf = await renderGridSolutionWebp(item);
      const storagePath = `community/diverse-pack/${String(i + 1).padStart(3, "0")}-${slugify(item.title)}.webp`;
      const { error: upErr } = await supabase.storage
        .from("social-media")
        .upload(storagePath, webpBuf, { contentType: "image/webp", upsert: true });
      if (upErr) throw upErr;
      mediaUrl = supabase.storage.from("social-media").getPublicUrl(storagePath).data.publicUrl;
      mediaType = "image";
    } else if (item.format === "notebook") {
      const webpBuf = await renderNotebookWebp(item);
      const storagePath = `community/diverse-pack/${String(i + 1).padStart(3, "0")}-${slugify(item.title)}.webp`;
      const { error: upErr } = await supabase.storage
        .from("social-media")
        .upload(storagePath, webpBuf, { contentType: "image/webp", upsert: true });
      if (upErr) throw upErr;
      mediaUrl = supabase.storage.from("social-media").getPublicUrl(storagePath).data.publicUrl;
      mediaType = "image";
    }

    const h = hashString(`${acc.id}-${item.title}`);
    const likes = 42 + (h % 140);
    const saves = Math.max(8, Math.round(likes * 0.35));
    const shares = Math.max(3, Math.round(likes * 0.14));
    const comments = 1 + (h % 6);
    const createdAt = new Date(now - (i + 1) * 5 * 60 * 1000).toISOString();

    const { error: insErr } = await supabase.from("social_posts").insert({
      author_id: acc.id,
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
      target_grade: "Lise & Genel",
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
      postsTarget: DIVERSE_POSTS.length,
      postsCreated,
      postsSkipped,
    }),
  );
}

main().catch((err) => {
  console.error("Failed:", err);
  process.exit(1);
});
