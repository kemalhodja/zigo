/* global console, process */

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { createClient } from "@supabase/supabase-js";

const root = process.cwd();

function loadEnvFile(name) {
  const filePath = join(root, name);
  if (!existsSync(filePath)) return;
  for (const line of readFileSync(filePath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const separator = trimmed.indexOf("=");
    if (separator === -1) continue;
    const key = trimmed.slice(0, separator).trim();
    const value = trimmed.slice(separator + 1).trim().replace(/^['"]|['"]$/g, "");
    if (!process.env[key]) process.env[key] = value;
  }
}

for (const file of [
  ".env.local",
  ".env.production.local",
  ".env.vercel.production.local",
  ".env.vercel.production",
  ".env.check",
  ".env",
]) {
  loadEnvFile(file);
}

const STARTER_POSTS = [
  {
    caption:
      "Kesirleri 60 saniyede görselleştir: önce parça, sonra sayı doğrusu, sonra mini pratik.",
    media_type: "video",
    is_reel: true,
    preferredAreas: ["LGS Matematik", "YKS Matematik"],
  },
  {
    caption:
      "LGS Matematik için günlük 5 dakikalık tekrar rutini: 2 soru, 1 hata analizi, 1 mini hedef.",
    media_type: "image",
    is_reel: false,
    preferredAreas: ["LGS Matematik", "YKS Matematik"],
  },
  {
    caption: "Bitkiler ışığa neden yönelir? Evde veliyle güvenli pencere deneyi.",
    media_type: "video",
    is_reel: true,
    preferredAreas: ["LGS Fen Bilimleri", "YKS Biyoloji"],
  },
];

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRole) {
    console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.");
    process.exit(1);
  }

  const admin = createClient(url, serviceRole, { auth: { persistSession: false } });
  const { count, error: countError } = await admin
    .from("social_posts")
    .select("id", { count: "exact", head: true });

  if (countError) {
    console.error("FAIL Could not read social_posts:", countError.message);
    process.exit(1);
  }

  if ((count ?? 0) >= 3) {
    console.log(`SKIP Feed seed — ${count} social posts already exist.`);
    return;
  }

  const [{ data: demoTeacher }, { data: verifiedTeachers }] = await Promise.all([
    admin
      .from("users")
      .select("id, full_name, role, is_verified, city")
      .eq("id", "00000000-0000-4000-8000-000000000102")
      .maybeSingle(),
    admin
      .from("users")
      .select("id, full_name, role, is_verified, city")
      .eq("role", "teacher")
      .eq("is_verified", true)
      .order("created_at", { ascending: true })
      .limit(20),
  ]);

  const systemTeachers = (verifiedTeachers ?? []).filter(
    (t) =>
      t.id.startsWith("00000000-0000-4000-8000-") ||
      /^(Test Öğretmen|Süper Test Öğretmen|Mert Yilmaz|Mert Demir|Aylin Kaya)$/i.test(t.full_name || ""),
  );

  const candidates = [
    ...(demoTeacher ? [demoTeacher] : []),
    ...systemTeachers.filter((t) => t.id !== demoTeacher?.id),
  ];

  if (candidates.length === 0) {
    console.error("FAIL No verified teacher found for starter educational feed.");
    process.exit(1);
  }

  const { data: areas } = await admin
    .from("education_areas")
    .select("id, area_name")
    .order("id", { ascending: true })
    .limit(50);

  const fallbackAreaId = areas?.[0]?.id ?? null;
  if (!fallbackAreaId) {
    console.error("FAIL No education_areas found.");
    process.exit(1);
  }

  console.log(`Seeding starter educational posts across ${candidates.length} verified teacher candidate(s)...`);

  let candidateIndex = 0;
  for (const starter of STARTER_POSTS) {
    const prefix = starter.caption.slice(0, 28);
    const { data: existing } = await admin
      .from("social_posts")
      .select("id")
      .ilike("caption", `${prefix}%`)
      .limit(1);

    if (existing && existing.length > 0) {
      continue;
    }

    const matchedArea = areas?.find((a) => starter.preferredAreas.includes(a.area_name));
    const areaId = matchedArea?.id ?? fallbackAreaId;

    let inserted = false;
    while (candidateIndex < candidates.length && !inserted) {
      const author = candidates[candidateIndex++];
      const { error: insertErr } = await admin.from("social_posts").insert({
        author_id: author.id,
        area_id: areaId,
        caption: starter.caption,
        media_url: null,
        media_type: starter.media_type,
        is_reel: starter.is_reel,
      });

      if (!insertErr) {
        inserted = true;
        console.log(`  + Inserted starter post by ${author.full_name}`);
      } else if (!insertErr.message.includes("Günlük paylaşım limitinizi")) {
        console.error("FAIL inserting starter post:", insertErr.message);
        process.exit(1);
      }
    }
  }

  const { count: afterCount } = await admin
    .from("social_posts")
    .select("id", { count: "exact", head: true });
  console.log(`PASS Feed seed complete — ${afterCount ?? 0} social posts.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
