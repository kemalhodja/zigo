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

const ARTIFACT_DIR =
  "C:/Users/VICTUS/.gemini/antigravity/brain/73a8af34-6d91-4364-9227-6486a9b6a5f4";

const PORTRAITS = {
  female: [
    "portrait_f1_1797797913996.jpg",
    "portrait_f2_1797797915132.jpg",
    "portrait_f3_jpg_1797797915822.jpg",
    "portrait_f4_1797797915709.jpg",
  ],
  male: [
    "portrait_m1_jpg_1797797912188.jpg",
    "portrait_m2_1797797912863.jpg",
    "portrait_m3_jpg_1797797916382.jpg",
    "portrait_m4_jpg_1797797916718.jpg",
  ],
};

const FEMALE_NAMES = new Set([
  "ayşe", "fatma", "zeynep", "elif", "merve", "esra", "derya", "selin", "gizem", "irem",
  "nihan", "sinem", "burcu", "aylin", "ebru", "pınar", "ceren", "büşra", "gamze", "melis",
  "damla", "aslı", "tuğba", "özge", "sevgi", "başak", "ece", "seda", "yaren",
]);

function inferGender(fullName) {
  const clean = String(fullName || "")
    .split("•")[0]
    .replace(/^(Prof\.|Dr\.|Doç\.|Öğr\.)\s+/i, "")
    .trim();
  const first = (clean.split(/\s+/)[0] || "").toLocaleLowerCase("tr-TR");
  return FEMALE_NAMES.has(first) ? "female" : "male";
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

  const uploadedUrls = { female: [], male: [] };

  for (const gender of ["female", "male"]) {
    for (let i = 0; i < PORTRAITS[gender].length; i += 1) {
      const fileName = PORTRAITS[gender][i];
      const fullPath = path.join(ARTIFACT_DIR, fileName);
      if (!fs.existsSync(fullPath)) {
        throw new Error(`Missing portrait file: ${fullPath}`);
      }
      const webpBuf = await sharp(fullPath)
        .resize(256, 256, { fit: "cover" })
        .webp({ quality: 88 })
        .toBuffer();
      const storagePath = `community/portraits/${gender}-${i + 1}.webp`;
      const { error } = await supabase.storage
        .from("avatars")
        .upload(storagePath, webpBuf, { contentType: "image/webp", upsert: true });
      if (error) throw error;
      const { data } = supabase.storage.from("avatars").getPublicUrl(storagePath);
      uploadedUrls[gender].push(data.publicUrl);
    }
  }

  const client = new Client({ connectionString: pgUrl, ssl: { rejectUnauthorized: false } });
  await client.connect();

  const { rows: allUsers } = await client.query(`
    SELECT id, full_name
    FROM public.users
    ORDER BY id
  `);

  const batchSize = 500;
  let updatedCount = 0;

  for (let offset = 0; offset < allUsers.length; offset += batchSize) {
    const chunk = allUsers.slice(offset, offset + batchSize);
    const values = [];
    const params = [];

    for (let j = 0; j < chunk.length; j += 1) {
      const t = chunk[j];
      const gender = inferGender(t.full_name);
      const pool = uploadedUrls[gender];
      const h = crypto.createHash("md5").update(t.id).digest().readUInt32BE(0);
      const avatarUrl = pool[h % pool.length];
      const b = params.length;
      values.push(`($${b + 1}::uuid, $${b + 2})`);
      params.push(t.id, avatarUrl);
    }

    const res = await client.query(
      `UPDATE public.users AS u
       SET avatar_url = v.avatar_url
       FROM (VALUES ${values.join(",")}) AS v(id, avatar_url)
       WHERE u.id = v.id`,
      params,
    );
    updatedCount += res.rowCount ?? 0;
  }

  const { rows: verifyRows } = await client.query(`
    SELECT
      count(*)::int AS total_users,
      count(*) FILTER (WHERE avatar_url IS NULL OR btrim(avatar_url) = '')::int AS missing_avatar,
      count(*) FILTER (WHERE avatar_url LIKE '%/community/portraits/%')::int AS real_portrait_avatars
    FROM public.users
  `);

  await client.end();

  console.log(
    JSON.stringify({
      profilesTargeted: allUsers.length,
      updatedCount,
      ...verifyRows[0],
    }),
  );
}

main().catch((err) => {
  console.error("Failed:", err);
  process.exit(1);
});
