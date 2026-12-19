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

const TEACHER_ACCOUNTS = [
  {
    key: "hakan_mat",
    email: "hakan.yildirim.mat@zigo.edu.tr",
    fullName: "Hakan Yıldırım • AYT Matematik",
    city: "Ankara",
    district: "Çankaya",
    bio: "14 yıllık AYT Matematik öğretmeni. Türev, integral ve limit soru kampları.",
    areaId: 1,
    bg: "#1e40af",
  },
  {
    key: "merve_tr",
    email: "merve.sahin.tr@zigo.edu.tr",
    fullName: "Merve Şahin • TYT Türkçe",
    city: "İzmir",
    district: "Karşıyaka",
    bio: "Paragraf hızlandırma teknikleri, ses bilgisi ve noktalama işaretleri.",
    areaId: 3,
    bg: "#be123c",
  },
  {
    key: "kaan_lgs",
    email: "kaan.celik.lgsmat@zigo.edu.tr",
    fullName: "Kaan Çelik • LGS Matematik",
    city: "İstanbul",
    district: "Üsküdar",
    bio: "Yeni nesil LGS matematik soruları, üslü-köklü ifadeler ve olasılık.",
    areaId: 1,
    bg: "#0369a1",
  },
  {
    key: "esra_bio",
    email: "esra.aydin.bio@zigo.edu.tr",
    fullName: "Esra Aydın • Biyoloji",
    city: "Bursa",
    district: "Osmangazi",
    bio: "TYT-AYT Biyoloji. Sistemler, genetik şifre ve ekoloji özetleri.",
    areaId: 2,
    bg: "#047857",
  },
  {
    key: "tolga_fizik",
    email: "tolga.karakus.fizik@zigo.edu.tr",
    fullName: "Tolga Karakuş • AYT Fizik",
    city: "Antalya",
    district: "Muratpaşa",
    bio: "Elektrik, manyetizma ve modern fizik kavram yanılgıları.",
    areaId: 2,
    bg: "#4338ca",
  },
  {
    key: "derya_kimya",
    email: "derya.koc.kimya@zigo.edu.tr",
    fullName: "Derya Koç • Kimya Atölyesi",
    city: "Eskişehir",
    district: "Odunpazarı",
    bio: "Organik kimya, kimyasal denge ve mol kavramı pratikleri.",
    areaId: 2,
    bg: "#0f766e",
  },
  {
    key: "murat_tarih",
    email: "murat.ozdemir.tarih@zigo.edu.tr",
    fullName: "Murat Özdemir • Tarih",
    city: "Konya",
    district: "Selçuklu",
    bio: "İnkılap Tarihi, Osmanlı Kültür ve Medeniyeti kronoloji notları.",
    areaId: 4,
    bg: "#b45309",
  },
  {
    key: "irem_cog",
    email: "irem.akin.cog@zigo.edu.tr",
    fullName: "İrem Akın • Coğrafya",
    city: "Trabzon",
    district: "Ortahisar",
    bio: "Türkiye'nin yer şekilleri, iklim tipleri ve harita okuma dersleri.",
    areaId: 4,
    bg: "#0284c7",
  },
  {
    key: "eren_ing",
    email: "eren.yalcin.ing@zigo.edu.tr",
    fullName: "Eren Yalçın • YDT İngilizce",
    city: "İstanbul",
    district: "Kadıköy",
    bio: "YDT & YKS Dil için akademik kelime, phrasal verb ve okuma stratejileri.",
    areaId: 3,
    bg: "#7c3aed",
  },
  {
    key: "gizem_geo",
    email: "gizem.kilic.geo@zigo.edu.tr",
    fullName: "Gizem Kılıç • Geometri",
    city: "Adana",
    district: "Çukurova",
    bio: "Üçgende benzerlik, çemberde açı ve analitik geometri çizimleri.",
    areaId: 1,
    bg: "#dc2626",
  },
  {
    key: "serkan_fel",
    email: "serkan.polat.fel@zigo.edu.tr",
    fullName: "Serkan Polat • Felsefe & Rehberlik",
    city: "Samsun",
    district: "Atakum",
    bio: "TYT Felsefe kavram sözlüğü ve sınav motivasyon rehberliği.",
    areaId: 101,
    bg: "#475569",
  },
  {
    key: "nihan_sinif",
    email: "nihan.tas.sinif@zigo.edu.tr",
    fullName: "Nihan Taş • Sınıf Öğretmeni",
    city: "Kayseri",
    district: "Melikgazi",
    bio: "1-4. sınıf okuma anlama, zihinden matematik ve eğlenceli etkinlikler.",
    areaId: 5,
    bg: "#db2777",
  },
  {
    key: "onur_kod",
    email: "onur.akbulut.stem@zigo.edu.tr",
    fullName: "Onur Akbulut • Bilişim & STEM",
    city: "Kocaeli",
    district: "İzmit",
    bio: "Python, algoritma mantığı ve ortaokul-lise robotik kodlama.",
    areaId: 4,
    bg: "#059669",
  },
  {
    key: "sinem_pdr",
    email: "sinem.demirci.pdr@zigo.edu.tr",
    fullName: "Sinem Demirci • Psikolojik Danışman",
    city: "Gaziantep",
    district: "Şehitkamil",
    bio: "Sınav kaygısı, verimli uyku düzeni ve veli-öğrenci iletişim rehberi.",
    areaId: 101,
    bg: "#9333ea",
  },
  {
    key: "volkan_kpss",
    email: "volkan.kaya.kpss@zigo.edu.tr",
    fullName: "Volkan Kaya • KPSS Vatandaşlık",
    city: "Mersin",
    district: "Yenişehir",
    bio: "Anayasa hukuku, idare ve güncel bilgiler soru çözümleri.",
    areaId: 102,
    bg: "#0f172a",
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
        `<text x="84" y="${330 + i * 68}" font-family="Segoe UI, Arial, sans-serif" font-size="29" font-weight="600" fill="#1e3a8a">${escapeXml(s)}</text>`,
    )
    .join("");

  const svg = `
    <svg width="1080" height="760" viewBox="0 0 1080 760" xmlns="http://www.w3.org/2000/svg">
      <rect width="1080" height="760" fill="#f8fafc"/>
      ${gridLines.join("")}
      <line x1="60" y1="0" x2="60" y2="760" stroke="#fca5a5" stroke-width="2"/>
      <rect x="84" y="42" width="360" height="44" rx="10" fill="#dbeafe"/>
      <text x="102" y="71" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="800" fill="#1d4ed8">${escapeXml(header)}</text>
      <text x="84" y="150" font-family="Segoe UI, Arial, sans-serif" font-size="30" font-weight="800" fill="#0f172a">${escapeXml(problem)}</text>
      <line x1="84" y1="185" x2="996" y2="185" stroke="#94a3b8" stroke-width="2" stroke-dasharray="8 6"/>
      <text x="84" y="245" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="800" fill="#dc2626">Çözüm:</text>
      ${stepsSvg}
      <rect x="84" y="610" width="912" height="84" rx="16" fill="#ecfdf5" stroke="#10b981" stroke-width="2.5"/>
      <text x="112" y="662" font-family="Segoe UI, Arial, sans-serif" font-size="29" font-weight="800" fill="#047857">${escapeXml(answer)}</text>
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
        `<text x="108" y="${232 + idx * 56}" font-family="Georgia, Segoe UI, serif" font-size="27" font-weight="600" fill="#1e293b">${escapeXml(line)}</text>`,
    )
    .join("");

  const svg = `
    <svg width="1080" height="760" viewBox="0 0 1080 760" xmlns="http://www.w3.org/2000/svg">
      <rect width="1080" height="760" fill="#fffdf7"/>
      ${ruled.join("")}
      <line x1="84" y1="0" x2="84" y2="760" stroke="#f87171" stroke-width="2.5"/>
      <text x="108" y="82" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="800" fill="#be123c">${escapeXml(tag)}</text>
      <text x="108" y="122" font-family="Georgia, Segoe UI, serif" font-size="35" font-weight="800" fill="#0f172a">${escapeXml(heading)}</text>
      ${body}
      <rect x="108" y="618" width="880" height="76" rx="12" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/>
      <text x="132" y="665" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="700" fill="#92400e">${escapeXml(note)}</text>
    </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 88 }).toBuffer();
}

const TEACHER_POSTS = [
  {
    accountKey: "hakan_mat",
    areaId: 1,
    format: "grid_solution",
    title: "Türevde Ekstremum Noktası: İlk Bakışta Kontrol",
    caption:
      "Bir fonksiyonun yerel maksimum veya minimum noktası için f'(x) = 0 koşulunu bulduktan sonra işaret tablosunu mutlaka kontrol edin.",
    header: "AYT MATEMATİK • TÜREV",
    problem: "f(x) = x³ - 3x² + 4 fonksiyonunun yerel minimum noktası nedir?",
    steps: [
      "1) Türev al: f'(x) = 3x² - 6x = 3x(x - 2) = 0",
      "2) Kökler: x = 0 ve x = 2",
      "3) İşaret: x = 2'de (-) → (+)'ya geçer; f(2) = 8 - 12 + 4 = 0",
    ],
    answer: "Sonuç: Yerel minimum (2, 0) noktasıdır",
  },
  {
    accountKey: "merve_tr",
    areaId: 3,
    format: "text_only",
    title: "Paragraf Sorularında 'Değinilmemiştir' Kökünü Hızlı Çözme",
    caption:
      "Olumsuz soru köklerinde önce şıklardaki anahtar kelimeleri çizip sonra metni taramak, metni iki kez okuma zorunluluğunu ortadan kaldırır. Bugünkü denemede mutlaka uygula!",
  },
  {
    accountKey: "kaan_lgs",
    areaId: 1,
    format: "grid_solution",
    title: "LGS Üslü İfadeler: Tabanları Eşitleme Taktiği",
    caption:
      "8, 16, 32 gibi sayıları gördüğünde hemen 2'nin kuvveti olarak yaz; işlem bir anda sadeleşir.",
    header: "LGS MATEMATİK • ÜSLÜ SAYILAR",
    problem: "8⁴ · 16⁻² işleminin sonucu 2'nin kaçıncı kuvvetidir?",
    steps: [
      "1) 8 = 2³ ve 16 = 2⁴ olarak dönüştür",
      "2) (2³)⁴ · (2⁴)⁻² = 2¹² · 2⁻⁸",
      "3) Tabanlar aynı, üsleri topla: 12 + (-8)",
    ],
    answer: "Sonuç: 2⁴ = 16",
  },
  {
    accountKey: "esra_bio",
    areaId: 2,
    format: "notebook",
    title: "TYT Biyoloji: Enzimlerin Çalışmasını Etkileyen Faktörler",
    caption:
      "Sıcaklık, pH ve substrat yüzeyi sorularında grafik yorumlama hatası yapmamak için temel kurallar:",
    tag: "TYT BİYOLOJİ • DEFTER NOTU",
    heading: "Enzim Kinetiği Hızlı Özet",
    lines: [
      "• Enzimler protein yapılıdır; yüksek sıcaklıkta denatüre olur.",
      "• Düşük sıcaklıkta yapısı bozulmaz, sadece çalışması durur.",
      "• Substrat yüzeyi arttıkça tepkime hızı artar.",
      "• Enzimler aktivasyon enerjisini düşürür, ΔH'ı değiştirmez.",
    ],
    note: "Not: Enzimler tepkimeden değişmeden çıkar ve tekrar tekrar kullanılabilir.",
  },
  {
    accountKey: "tolga_fizik",
    areaId: 2,
    format: "text_only",
    title: "Elektrik Devrelerinde Kısa Devre Nasıl Fark Edilir?",
    caption:
      "Harflendirme yönteminde bir direncin iki ucu da aynı harfi alıyorsa o dirençten akım geçmez (kısa devre). Karmaşık devrelerde ilk yapacağın şey mutlaka harflendirme olsun.",
  },
  {
    accountKey: "derya_kimya",
    areaId: 2,
    format: "notebook",
    title: "Kimyasal Türler Arası Etkileşimler: Güçlü vs Zayıf",
    caption:
      "İyonik, kovalent ve hidrojen bağlarını karıştırmamak için tek sayfa defter özeti.",
    tag: "TYT KİMYA • DEFTER NOTU",
    heading: "Bağ Türleri Karşılaştırması",
    lines: [
      "• Güçlü (40 kJ/mol üzeri): İyonik, Kovalent, Metalik Bağ",
      "• Zayıf (40 kJ/mol altı): Hidrojen Bağı ve Van der Waals",
      "• Hidrojen bağı sadece H'nin F, O, N ile yaptığı bileşiklerde!",
      "• Hal değişimlerinde zayıf etkileşimler kopar/oluşur.",
    ],
    note: "İpucu: Apolar moleküller arasında yalnızca London kuvvetleri bulunur.",
  },
  {
    accountKey: "murat_tarih",
    areaId: 4,
    format: "text_only",
    title: "Kurtuluş Savaşı Kronolojisi: Kongrelerin Sırası",
    caption:
      "Havza Genelgesi → Amasya Genelgesi → Erzurum Kongresi → Sivas Kongresi → Amasya Görüşmeleri.\n\nBu 5 adımı sırasıyla bilmek İnkılap Tarihi'ndeki neden-sonuç sorularının yarısını çözdürür!",
  },
  {
    accountKey: "irem_cog",
    areaId: 4,
    format: "text_only",
    title: "Türkiye İklimleri: Hangi Bölgede En Çok Yağış Ne Zaman?",
    caption:
      "Karadeniz: Sonbahar • Akdeniz: Kış • İç Anadolu: İlkbahar • Erzurum-Kars: Yaz.\n\nKüçük tekerleme: 'E-İ-K-A' (İlkbahar-Yaz-Sonbahar-Kış sırası yerine İç Anadolu'dan saat yönünde dön!).",
  },
  {
    accountKey: "eren_ing",
    areaId: 3,
    format: "notebook",
    title: "YDT İngilizce: En Çok Çıkan 5 Bağlaç ve Kullanımı",
    caption:
      "Although, Despite, Therefore, However ve Unless arasındaki cümle yapısı farklarını karıştırmayın.",
    tag: "YDT İNGİLİZCE • GRAMER NOTU",
    heading: "Bağlaçlarda Yapı Farkı",
    lines: [
      "• Although / Even though + Tam Cümle (S + V)",
      "• Despite / In spite of + İsim veya V-ing",
      "• However / Nevertheless → Zıtlık (nokta/noktalı virgül)",
      "• Unless = If ... not (Olumsuz şart bildirir)",
    ],
    note: "Tip: Boşluktan hemen sonra isim öbeği varsa 'Despite' seçeneğini önceliklendir!",
  },
  {
    accountKey: "gizem_geo",
    areaId: 1,
    format: "grid_solution",
    title: "Üçgende Açıortay Teoremi: Oran Kurma",
    caption:
      "İç açıortay karşı kenarı yan kenarlarla orantılı böler. Kuralı kurarken kolların tabanlara oranını yaz.",
    header: "GEOMETRİ • AÇIORTAY",
    problem: "ABC üçgeninde [AD] iç açıortay, |AB|=6, |AC|=9 ve |BD|=4 ise |DC| kaçtır?",
    steps: [
      "1) İç açıortay oranı: |AB| / |BD| = |AC| / |DC|",
      "2) Değerleri yerleştir: 6 / 4 = 9 / |DC|",
      "3) İçler dışlar: 6 · |DC| = 36",
    ],
    answer: "Sonuç: |DC| = 6 cm",
  },
  {
    accountKey: "serkan_fel",
    areaId: 101,
    format: "text_only",
    title: "Deneme Netlerin Sabitlendiyse Ne Yapmalısın?",
    caption:
      "Netlerin bir süre aynı bantta kalması ('plato dönemi') gelişmediğin anlamına gelmez. Bu dönemde genel deneme sayısını hafifçe azaltıp eksik olduğun 2 alt konuya nokta atışı soru çözümü eklemek sıçrama yaratır.",
  },
  {
    accountKey: "nihan_sinif",
    areaId: 5,
    format: "text_only",
    title: "İlkokulda Zihinden Toplama İçin '10'a Tamamlama' Oyunu",
    caption:
      "8 + 5 işlemini parmak sayarak yapmak yerine 8'i 10'a tamamlamak için 5'ten 2 alıp (10 + 3 = 13) şeklinde düşünmek çocukların işlem hızını inanılmaz artırıyor!",
  },
  {
    accountKey: "onur_kod",
    areaId: 4,
    format: "external_link",
    title: "Python Resmi Dokümantasyonu ve Başlangıç Rehberi",
    caption:
      "Algoritma ve Python temellerini sıfırdan öğrenmek isteyen öğrenciler için en temiz ücretsiz başvuru kaynağı.",
    externalUrl: "https://docs.python.org/3/tutorial/",
  },
  {
    accountKey: "sinem_pdr",
    areaId: 101,
    format: "text_only",
    title: "Sınav Öncesi Gece 01:00'e Kadar Ders Çalışmak Neden Zararlı?",
    caption:
      "Bilgi, uyku sırasında (özellikle REM ve derin uyku evrelerinde) kısa süreli bellekten uzun süreli belleğe aktarılır. Uykudan çaldığın her saat ertesi günkü dikkat ve hatırlama performansından düşer.",
  },
  {
    accountKey: "volkan_kpss",
    areaId: 102,
    format: "external_link",
    title: "Resmi Mevzuat Bilgi Sistemi (Anayasa & Kanunlar)",
    caption:
      "KPSS Vatandaşlık ve güncel anayasa değişikliklerini doğrudan birincil kaynaktan takip etmek için resmi portal.",
    externalUrl: "https://www.mevzuat.gov.tr",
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

  for (const acc of TEACHER_ACCOUNTS) {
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

    const avatarBuf = await renderAvatarWebp(acc.fullName, acc.bg);
    const avatarPath = `community/teacher-${acc.key}.webp`;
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
        reputation_score: 93,
        level: 6,
        total_points: 2400,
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

  for (let i = 0; i < TEACHER_POSTS.length; i += 1) {
    const item = TEACHER_POSTS[i];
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
    const mediaType = "image";

    if (item.format === "grid_solution") {
      const webpBuf = await renderGridSolutionWebp(item);
      const storagePath = `community/teachers-wave-2/${String(i + 1).padStart(3, "0")}-${slugify(item.title)}.webp`;
      const { error: upErr } = await supabase.storage
        .from("social-media")
        .upload(storagePath, webpBuf, { contentType: "image/webp", upsert: true });
      if (upErr) throw upErr;
      mediaUrl = supabase.storage.from("social-media").getPublicUrl(storagePath).data.publicUrl;
    } else if (item.format === "notebook") {
      const webpBuf = await renderNotebookWebp(item);
      const storagePath = `community/teachers-wave-2/${String(i + 1).padStart(3, "0")}-${slugify(item.title)}.webp`;
      const { error: upErr } = await supabase.storage
        .from("social-media")
        .upload(storagePath, webpBuf, { contentType: "image/webp", upsert: true });
      if (upErr) throw upErr;
      mediaUrl = supabase.storage.from("social-media").getPublicUrl(storagePath).data.publicUrl;
    }

    const h = hashString(`${acc.id}-${item.title}`);
    const likes = 38 + (h % 145);
    const saves = Math.max(8, Math.round(likes * 0.36));
    const shares = Math.max(3, Math.round(likes * 0.14));
    const comments = 1 + (h % 5);
    const createdAt = new Date(now - (i + 1) * 4 * 60 * 1000).toISOString();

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
      accountsTotal: TEACHER_ACCOUNTS.length,
      accountsCreated,
      postsTarget: TEACHER_POSTS.length,
      postsCreated,
      postsSkipped,
    }),
  );
}

main().catch((err) => {
  console.error("Failed:", err);
  process.exit(1);
});
