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

function deterministicUuid(seed) {
  const hex = crypto.createHash("sha256").update(seed).digest("hex").slice(0, 32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

const FIRST_NAMES = [
  "Ahmet", "Mehmet", "Mustafa", "Ali", "Hüseyin", "Hasan", "İbrahim", "İsmail", "Yusuf", "Murat",
  "Ömer", "Burak", "Emre", "Caner", "Tolga", "Kaan", "Hakan", "Serkan", "Volkan", "Onur",
  "Kemal", "Tarık", "Barış", "Umut", "Cem", "Sinan", "Okan", "Alper", "Erdem", "Furkan",
  "Ayşe", "Fatma", "Zeynep", "Elif", "Merve", "Esra", "Derya", "Selin", "Gizem", "İrem",
  "Nihan", "Sinem", "Burcu", "Aylin", "Deniz", "Ebru", "Pınar", "Ceren", "Büşra", "Gamze",
  "Melis", "Damla", "Aslı", "Tuğba", "Özge", "Sevgi", "Başak", "Ece", "Seda", "Yaren",
];

const LAST_NAMES = [
  "Yılmaz", "Kaya", "Demir", "Şahin", "Çelik", "Yıldız", "Yıldırım", "Öztürk", "Aydın", "Özdemir",
  "Arslan", "Doğan", "Kılıç", "Aslan", "Çetin", "Kara", "Koç", "Kurt", "Özkan", "Şimşek",
  "Polat", "Korkmaz", "Çakır", "Erdoğan", "Yalçın", "Güneş", "Aksoy", "Akın", "Karaca", "Taş",
  "Akbulut", "Demirci", "Ertaş", "Tunç", "Sezer", "Karahan", "Karakuş", "Tekin", "Bozkurt", "Sarı",
  "Avcı", "Bulut", "Güler", "Keskin", "Ünal", "Turan", "Işık", "Kaplan", "Duman", "Eren",
];

const SUBJECTS = [
  { label: "TYT-AYT Matematik", bio: "10+ yıl deneyim. Fonksiyonlar, türev, integral ve yeni nesil problem kampları." },
  { label: "LGS Matematik", bio: "Yeni nesil LGS matematik sorularını görsel modelleme ve hızlı çözüm teknikleriyle anlatır." },
  { label: "Geometri & Analitik", bio: "Üçgenler, çember, katı cisimler ve analitik geometri odaklı birebir ders ve soru çözümü." },
  { label: "TYT-AYT Fizik", bio: "Mekanik, elektrik, manyetizma ve optikte kavram yanılgılarını bitiren deneyimli fizik öğretmeni." },
  { label: "TYT-AYT Kimya", bio: "Mol kavramı, kimyasal denge, asit-baz ve organik kimyada sıfırdan ileri düzeye rehberlik." },
  { label: "TYT-AYT Biyoloji", bio: "Hücre, genetik, sistemler ve ekoloji konularında hafıza teknikleriyle kalıcı öğrenme." },
  { label: "TYT Türkçe & Edebiyat", bio: "Paragraf hızlandırma, dil bilgisi püf noktaları ve AYT edebiyat dönem özetleri." },
  { label: "Tarih & İnkılap", bio: "Kronolojik harita anlatımıyla TYT-AYT ve KPSS Tarih derslerinde yüksek net hedefi." },
  { label: "Coğrafya", bio: "Harita okuryazarlığı, iklim tipleri ve Türkiye coğrafyası odaklı görsel dersler." },
  { label: "YDT İngilizce", bio: "Akademik kelime, okuduğunu anlama, çeviri ve gramer stratejileri uzmanı." },
  { label: "LGS Fen Bilimleri", bio: "Deney ve günlük hayat temelli LGS Fen Bilimleri konu ve soru koçu." },
  { label: "Bilişim & STEM", bio: "Python, algoritma mantığı, veri bilimi ve proje tabanlı STEM eğitimi." },
  { label: "Felsefe & Rehberlik", bio: "Sınav stratejisi, deneme analizi, odak yönetimi ve TYT Felsefe kavramları." },
  { label: "Sınıf Öğretmeni", bio: "1-4. sınıf okuma-anlama, temel matematik ve dikkat geliştirme uzmanı." },
];

const CITIES = [
  ["İstanbul", "Kadıköy"],
  ["İstanbul", "Beşiktaş"],
  ["İstanbul", "Üsküdar"],
  ["İstanbul", "Bakırköy"],
  ["Ankara", "Çankaya"],
  ["Ankara", "Yenimahalle"],
  ["İzmir", "Karşıyaka"],
  ["İzmir", "Bornova"],
  ["Bursa", "Nilüfer"],
  ["Antalya", "Muratpaşa"],
  ["Eskişehir", "Odunpazarı"],
  ["Konya", "Selçuklu"],
  ["Adana", "Çukurova"],
  ["Trabzon", "Ortahisar"],
  ["Samsun", "Atakum"],
  ["Kayseri", "Melikgazi"],
  ["Kocaeli", "İzmit"],
  ["Gaziantep", "Şehitkamil"],
  ["Mersin", "Yenişehir"],
  ["Denizli", "Pamukkale"],
];

const AVATAR_COLORS = [
  "#1d4ed8", "#047857", "#be123c", "#6d28d9", "#b45309", "#0369a1",
  "#4338ca", "#0f766e", "#dc2626", "#059669", "#7c3aed", "#0284c7",
  "#db2777", "#475569", "#1e40af", "#9333ea", "#0f172a", "#15803d",
  "#c2410c", "#1e3a8a", "#9f1239", "#0e7490", "#4f46e5", "#334155",
];

async function uploadAvatarPool(supabase) {
  const urls = [];
  for (let i = 0; i < AVATAR_COLORS.length; i += 1) {
    const color = AVATAR_COLORS[i];
    const svg = `
      <svg width="200" height="200" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
        <rect width="200" height="200" rx="100" fill="${color}" />
        <circle cx="100" cy="78" r="32" fill="rgba(255,255,255,0.9)" />
        <path d="M44 168 C44 134, 156 134, 156 168" fill="rgba(255,255,255,0.9)" />
      </svg>`;
    const buf = await sharp(Buffer.from(svg)).webp({ quality: 82 }).toBuffer();
    const storagePath = `community/pool/teacher-avatar-${String(i + 1).padStart(2, "0")}.webp`;
    const { error } = await supabase.storage
      .from("avatars")
      .upload(storagePath, buf, { contentType: "image/webp", upsert: true });
    if (error) throw error;
    urls.push(supabase.storage.from("avatars").getPublicUrl(storagePath).data.publicUrl);
  }
  return urls;
}

async function main() {
  loadEnv();
  const targetCount = 10000;
  const batchSize = 500;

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

  console.log("Uploading 24-variant avatar pool...");
  const avatarUrls = await uploadAvatarPool(supabase);

  const client = new Client({
    connectionString: pgUrl,
    ssl: { rejectUnauthorized: false },
  });
  await client.connect();

  const { rows: instRows } = await client.query("SELECT instance_id FROM auth.users LIMIT 1");
  const instanceId = instRows[0]?.instance_id || "00000000-0000-0000-0000-000000000000";

  const { rows: areaRows } = await client.query("SELECT id FROM public.education_areas ORDER BY id");
  const areaIds = areaRows.map((r) => r.id);
  const { rows: taReg } = await client.query(
    "SELECT to_regclass('public.teacher_areas') AS tbl",
  );
  const hasTeacherAreas = Boolean(taReg[0]?.tbl);

  // Precompute a valid bcrypt-like placeholder hash once from existing user or static string
  const { rows: pwRows } = await client.query(
    "SELECT encrypted_password FROM auth.users WHERE encrypted_password IS NOT NULL LIMIT 1",
  );
  const encryptedPw =
    pwRows[0]?.encrypted_password || "$2a$10$7EqJtq98hPqEX7fNZaFWoOHiH4p0mL9k7x8f7w3r9y5p2q1m0s6u2";

  const nowIso = new Date().toISOString();
  let insertedAuth = 0;
  let insertedUsers = 0;

  for (let offset = 0; offset < targetCount; offset += batchSize) {
    const authValues = [];
    const authParams = [];
    const userValues = [];
    const userParams = [];
    const areaValues = [];
    const areaParams = [];

    for (let j = 0; j < batchSize && offset + j < targetCount; j += 1) {
      const idx = offset + j + 1;
      const email = `teacher.pool.${String(idx).padStart(5, "0")}@zigo.edu.tr`;
      const id = deterministicUuid(`zigo-teacher-pool-${idx}`);

      const first = FIRST_NAMES[idx % FIRST_NAMES.length];
      const last = LAST_NAMES[Math.floor(idx / FIRST_NAMES.length) % LAST_NAMES.length];
      const subj = SUBJECTS[idx % SUBJECTS.length];
      const [city, district] = CITIES[idx % CITIES.length];
      const expYears = 3 + (idx % 18);
      const fullName = `${first} ${last} • ${subj.label}`;
      const bio = `${expYears} yıllık deneyim. ${subj.bio}`;
      const avatarUrl = avatarUrls[idx % avatarUrls.length];
      const rep = 88 + (idx % 12);
      const level = 5 + (idx % 6);
      const points = 1800 + ((idx * 37) % 4700);
      const areaId = areaIds.length > 0 ? areaIds[idx % areaIds.length] : null;

      // auth.users params (6 per row)
      const ab = authParams.length;
      authValues.push(
        `($${ab + 1}::uuid, $${ab + 2}::uuid, 'authenticated', 'authenticated', $${ab + 3}, $${ab + 4}, $${ab + 5}::timestamptz, '{"provider":"email","providers":["email"]}'::jsonb, $${ab + 6}::jsonb, $${ab + 5}::timestamptz, $${ab + 5}::timestamptz)`,
      );
      authParams.push(
        id,
        instanceId,
        email,
        encryptedPw,
        nowIso,
        JSON.stringify({ full_name: fullName, role: "teacher", city }),
      );

      // public.users params (10 per row)
      const ub = userParams.length;
      userValues.push(
        `($${ub + 1}::uuid, $${ub + 2}, $${ub + 3}, 'teacher', $${ub + 4}, $${ub + 5}, $${ub + 6}, $${ub + 7}, true, true, false, true, 'active', $${ub + 8}::int, $${ub + 9}::int, $${ub + 10}::int)`,
      );
      userParams.push(id, email, fullName, city, district, bio, avatarUrl, rep, level, points);

      if (areaId !== null) {
        const tb = areaParams.length;
        areaValues.push(`($${tb + 1}::uuid, $${tb + 2}::int)`);
        areaParams.push(id, areaId);
      }
    }

    const authRes = await client.query(
      `INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
       VALUES ${authValues.join(",")}
       ON CONFLICT (id) DO NOTHING`,
      authParams,
    );
    insertedAuth += authRes.rowCount ?? 0;

    const userRes = await client.query(
      `INSERT INTO public.users (id, email, full_name, role, city, district, bio, avatar_url, is_verified, is_premium, is_private, role_selection_completed, account_status, reputation_score, level, total_points)
       VALUES ${userValues.join(",")}
       ON CONFLICT (id) DO UPDATE SET
         full_name = EXCLUDED.full_name,
         city = EXCLUDED.city,
         district = EXCLUDED.district,
         bio = EXCLUDED.bio,
         avatar_url = EXCLUDED.avatar_url,
         is_verified = EXCLUDED.is_verified,
         is_premium = EXCLUDED.is_premium,
         is_private = EXCLUDED.is_private,
         role_selection_completed = EXCLUDED.role_selection_completed,
         account_status = EXCLUDED.account_status,
         reputation_score = EXCLUDED.reputation_score,
         level = EXCLUDED.level,
         total_points = EXCLUDED.total_points`,
      userParams,
    );
    insertedUsers += userRes.rowCount ?? 0;

    if (hasTeacherAreas && areaValues.length > 0) {
      await client.query(
        `INSERT INTO public.teacher_areas (teacher_id, area_id)
         VALUES ${areaValues.join(",")}
         ON CONFLICT (teacher_id, area_id) DO NOTHING`,
        areaParams,
      );
    }

    if ((offset + batchSize) % 2000 === 0) {
      console.log(`Progress: ${Math.min(offset + batchSize, targetCount)} / ${targetCount}`);
    }
  }

  const { rows: totalRows } = await client.query(
    "SELECT count(*)::int AS total_teachers FROM public.users WHERE role = 'teacher'",
  );

  await client.end();

  console.log(
    JSON.stringify({
      targetCount,
      insertedAuth,
      insertedUsers,
      totalTeachersInDb: totalRows[0]?.total_teachers ?? 0,
    }),
  );
}

main().catch((err) => {
  console.error("Failed:", err);
  process.exit(1);
});
