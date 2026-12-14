import fs from "node:fs";
import path from "node:path";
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

function hashString(input) {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const STUDY_COMMENTS = [
  "Hocam özellikle özet tablo kısmı çok net olmuş, denemeden önce mutlaka tekrar bakacağım.",
  "Kaydettim! Bu konuda hep küçük işlem hatası yapıyordum, adım adım anlatım çok iyi geldi.",
  "Çok sade ve akılda kalıcı anlatılmış, emeğinize sağlık hocam.",
  "Sınıfta da benzer bir örnek çözmüştük, bu görsel iyice pekiştirdi.",
  "Paylaşım için teşekkürler hocam, tam aradığım pratik kural buydu.",
  "Çocuğumla birlikte inceledik, konu akışı gerçekten çok anlaşılır.",
  "Son maddedeki püf nokta tek başına soru çözdürür, elinize sağlık!",
  "Bu serinin devamını da bekliyoruz hocam, çok faydalı oluyor.",
  "Tekrar listeme ekledim, kısa sürede konuyu toparlamak için birebir.",
  "Formülü ezberlemek yerine mantığını görmek çok rahatlattı, teşekkürler!",
  "Soru çözümünde zaman kazandıran harika bir yöntem olmuş.",
  "Deneme analizinden sonra tam bu konuya bakacaktım, denk geldi!",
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

  const { data: posts, error: postsError } = await supabase
    .from("social_posts")
    .select("id, author_id, title, likes_count, comments_count, shares_count, saves_count, created_at")
    .order("created_at", { ascending: false });

  if (postsError) throw postsError;
  if (!posts || posts.length === 0) {
    console.log("No posts found.");
    return;
  }

  const { data: commenters, error: usersError } = await supabase
    .from("users")
    .select("id, role")
    .in("role", ["student", "parent"])
    .limit(40);

  if (usersError) throw usersError;
  const commenterIds = (commenters ?? []).map((u) => u.id).filter(Boolean);

  // Check existing comments per post to avoid duplicating comments on re-runs
  const { data: existingComments } = await supabase
    .from("post_comments")
    .select("post_id");

  const existingCommentCounts = new Map();
  for (const row of existingComments ?? []) {
    existingCommentCounts.set(row.post_id, (existingCommentCounts.get(row.post_id) ?? 0) + 1);
  }

  // Insert realistic comments on the newest 60 posts that currently have 0 comments
  const commentsToInsert = [];
  const newestSlice = posts.slice(0, 60);
  if (commenterIds.length > 0) {
    for (let i = 0; i < newestSlice.length; i += 1) {
      const post = newestSlice[i];
      if ((existingCommentCounts.get(post.id) ?? 0) > 0) continue;

      const h = hashString(post.id);
      // ~85% of newest 60 posts get 1-3 real comments; ~15% stay at 0 for organic variance
      const targetComments = h % 100 < 15 ? 0 : 1 + (h % 3);
      for (let c = 0; c < targetComments; c += 1) {
        const userId = commenterIds[(h + c * 7 + i) % commenterIds.length];
        if (userId === post.author_id) continue;
        const content = STUDY_COMMENTS[(h + c * 5 + i) % STUDY_COMMENTS.length];
        const postTime = new Date(post.created_at || Date.now()).getTime();
        const commentTime = new Date(postTime + (c + 1) * 18 * 60 * 1000).toISOString();
        commentsToInsert.push({
          post_id: post.id,
          user_id: userId,
          content,
          moderation_status: "approved",
          created_at: commentTime,
        });
        existingCommentCounts.set(post.id, (existingCommentCounts.get(post.id) ?? 0) + 1);
      }
    }
  }

  if (commentsToInsert.length > 0) {
    const { error: insertCommentsError } = await supabase
      .from("post_comments")
      .insert(commentsToInsert);
    if (insertCommentsError) {
      throw insertCommentsError;
    }
  }

  // Update likes_count, saves_count, shares_count, comments_count realistically
  let updated = 0;
  for (let i = 0; i < posts.length; i += 1) {
    const post = posts[i];
    const h = hashString(post.id);
    const tier = h % 100;

    // Power-law-like realistic distribution:
    // 65% normal (14-64), 25% popular (65-145), 10% standout (146-285)
    let targetLikes = post.likes_count && post.likes_count > 0 ? post.likes_count : 0;
    if (targetLikes === 0) {
      if (tier < 65) {
        targetLikes = 14 + (h % 51);
      } else if (tier < 90) {
        targetLikes = 65 + (h % 81);
      } else {
        targetLikes = 146 + (h % 140);
      }
    }

    const saveRatio = 0.28 + ((h % 27) / 100); // 28% - 54% save rate for study notes
    const shareRatio = 0.08 + (((h >> 4) % 14) / 100); // 8% - 21% share rate

    const targetSaves =
      post.saves_count && post.saves_count > 0
        ? post.saves_count
        : Math.max(3, Math.round(targetLikes * saveRatio));
    const targetShares =
      post.shares_count && post.shares_count > 0
        ? post.shares_count
        : Math.max(1, Math.round(targetLikes * shareRatio));

    const realCommentCount = existingCommentCounts.get(post.id) ?? 0;
    const targetComments =
      realCommentCount > 0
        ? realCommentCount
        : post.comments_count && post.comments_count > 0
          ? post.comments_count
          : tier < 20
            ? 0
            : 1 + (h % 5);

    const needsUpdate =
      post.likes_count !== targetLikes ||
      post.saves_count !== targetSaves ||
      post.shares_count !== targetShares ||
      post.comments_count !== targetComments;

    if (needsUpdate) {
      const { error: updErr } = await supabase
        .from("social_posts")
        .update({
          likes_count: targetLikes,
          saves_count: targetSaves,
          shares_count: targetShares,
          comments_count: targetComments,
        })
        .eq("id", post.id);
      if (updErr) throw updErr;
      updated += 1;
    }
  }

  console.log(
    JSON.stringify({
      totalPosts: posts.length,
      commentsInserted: commentsToInsert.length,
      postsUpdated: updated,
    }),
  );
}

main().catch((err) => {
  console.error("Failed:", err);
  process.exit(1);
});
