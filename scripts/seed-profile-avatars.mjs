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

function extractInitials(fullName, email) {
  const clean = String(fullName || "")
    .split("•")[0]
    .replace(/^(Prof\.|Dr\.|Doç\.|Öğr\.)\s+/i, "")
    .trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toLocaleUpperCase("tr-TR");
  }
  if (parts.length === 1 && parts[0].length >= 2) {
    return parts[0].slice(0, 2).toLocaleUpperCase("tr-TR");
  }
  const fallback = String(email || "ZG").replace(/@.*/, "").slice(0, 2);
  return fallback.toUpperCase() || "ZG";
}

const GRADIENTS = [
  ["#1d4ed8", "#3b82f6"],
  ["#047857", "#10b981"],
  ["#be123c", "#f43f5e"],
  ["#6d28d9", "#8b5cf6"],
  ["#b45309", "#f59e0b"],
  ["#0369a1", "#0ea5e9"],
  ["#4338ca", "#6366f1"],
  ["#0f766e", "#14b8a6"],
  ["#a21caf", "#d946ef"],
  ["#334155", "#64748b"],
  ["#c2410c", "#f97316"],
  ["#0f172a", "#334155"],
];

async function renderMonogramWebp(initials, paletteIdx) {
  const [c1, c2] = GRADIENTS[paletteIdx % GRADIENTS.length];
  const svg = `
    <svg width="256" height="256" viewBox="0 0 256 256" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${c1}" />
          <stop offset="100%" stop-color="${c2}" />
        </linearGradient>
      </defs>
      <rect width="256" height="256" rx="128" fill="url(#g)" />
      <circle cx="128" cy="128" r="118" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="4" />
      <text x="128" y="148" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="88" font-weight="800" fill="#ffffff">${escapeXml(initials)}</text>
    </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 86 }).toBuffer();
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

  const client = new Client({ connectionString: pgUrl, ssl: { rejectUnauthorized: false } });
  await client.connect();

  const { rows: targetUsers } = await client.query(`
    SELECT id, full_name, email
    FROM public.users
    WHERE avatar_url IS NULL
       OR btrim(avatar_url) = ''
       OR avatar_url LIKE '%/community/pool/teacher-avatar-%'
    ORDER BY id
  `);

  console.log(`Found ${targetUsers.length} profiles needing personalized avatars.`);

  // Build unique (initials, paletteIdx) variants
  const variantSpecs = new Map();
  const userAssignments = [];

  for (const u of targetUsers) {
    const initials = extractInitials(u.full_name, u.email);
    const hash = crypto.createHash("md5").update(u.id).digest().readUInt32BE(0);
    const paletteIdx = hash % GRADIENTS.length;
    const key = `${initials}::${paletteIdx}`;
    if (!variantSpecs.has(key)) {
      const slugHex = Buffer.from(key, "utf8").toString("hex");
      variantSpecs.set(key, {
        initials,
        paletteIdx,
        storagePath: `community/monograms/${slugHex}.webp`,
      });
    }
    userAssignments.push({ id: u.id, key });
  }

  console.log(`Uploading ${variantSpecs.size} unique monogram avatars...`);
  const entries = Array.from(variantSpecs.entries());
  const urlByKey = new Map();

  const uploadConcurrency = 16;
  for (let i = 0; i < entries.length; i += uploadConcurrency) {
    const slice = entries.slice(i, i + uploadConcurrency);
    await Promise.all(
      slice.map(async ([key, spec]) => {
        const buf = await renderMonogramWebp(spec.initials, spec.paletteIdx);
        const { error } = await supabase.storage
          .from("avatars")
          .upload(spec.storagePath, buf, { contentType: "image/webp", upsert: true });
        if (error) throw error;
        const { data } = supabase.storage.from("avatars").getPublicUrl(spec.storagePath);
        urlByKey.set(key, data.publicUrl);
      }),
    );
  }

  // Bulk update public.users in batches of 500
  const batchSize = 500;
  let updatedCount = 0;
  for (let offset = 0; offset < userAssignments.length; offset += batchSize) {
    const chunk = userAssignments.slice(offset, offset + batchSize);
    const values = [];
    const params = [];
    for (let j = 0; j < chunk.length; j += 1) {
      const item = chunk[j];
      const b = params.length;
      values.push(`($${b + 1}::uuid, $${b + 2})`);
      params.push(item.id, urlByKey.get(item.key));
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
      count(*) FILTER (WHERE avatar_url LIKE '%/community/pool/teacher-avatar-%')::int AS generic_silhouette
    FROM public.users
  `);

  await client.end();

  console.log(
    JSON.stringify({
      targeted: targetUsers.length,
      uniqueMonogramsUploaded: variantSpecs.size,
      updatedCount,
      ...verifyRows[0],
    }),
  );
}

main().catch((err) => {
  console.error("Failed:", err);
  process.exit(1);
});
