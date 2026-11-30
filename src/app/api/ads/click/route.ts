import { NextResponse } from "next/server";

import { getCurrentProfile } from "@/lib/domain/profiles";
import { getUserSubscription } from "@/lib/domain/subscription";
import { checkRateLimitAsync } from "@/lib/server/rate-limit";
import { createAdminClient, hasServiceRoleEnv } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const dbClient = (hasServiceRoleEnv() ? createAdminClient() : null) ?? supabase;
    const profile = await getCurrentProfile(supabase);
    if (!profile) {
      return NextResponse.json({ error: "Dış bağlantıyı açmak için giriş yapmalısınız." }, { status: 401 });
    }

    const rate = await checkRateLimitAsync(`ad-click:${profile.id}`, 30, 60_000);
    if (!rate.allowed) {
      return NextResponse.json({ error: "Çok sık istek gönderildi." }, { status: 429 });
    }

    const sub = await getUserSubscription(supabase, profile.id);
    if (!sub.isPremium) {
      return NextResponse.json(
        { error: "Harici bağlantıları açmak için Zigo Plus aboneliği gereklidir.", requiresSubscription: true },
        { status: 403 },
      );
    }

    const body = (await request.json().catch(() => ({}))) as { postId?: string };
    if (!body.postId) {
      return NextResponse.json({ error: "Post ID eksik" }, { status: 400 });
    }

    const { data: post, error: fetchErr } = await dbClient
      .from("social_posts")
      .select("sponsored_click_count, sponsored_target_url, sponsored_status")
      .eq("id", body.postId)
      .maybeSingle();

    if (fetchErr || !post) {
      return NextResponse.json({ error: "Sponsorlu gönderi bulunamadı" }, { status: 404 });
    }

    if (post.sponsored_status !== "active" && post.sponsored_status !== "approved") {
      return NextResponse.json({ error: "Bu tanıtım aktif değil." }, { status: 400 });
    }

    const newClickCount = (post.sponsored_click_count || 0) + 1;

    await (dbClient.from("social_posts") as unknown as { update: (data: Record<string, unknown>) => { eq: (col: string, val: string) => Promise<unknown> } })
      .update({ sponsored_click_count: newClickCount })
      .eq("id", body.postId);

    return NextResponse.json({
      data: {
        clickCount: newClickCount,
        targetUrl: post.sponsored_target_url || null,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sunucu hatası" },
      { status: 500 },
    );
  }
}
