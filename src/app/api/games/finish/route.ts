import { NextResponse } from "next/server";

import { tryIsCurrentUserPlatformAdmin } from "@/lib/domain/admin";
import { isNightBanActive, turkeyHourAndDate } from "@/lib/domain/game-limits";
import { resolveStudentGameLimits } from "@/lib/domain/game-limits-server";
import { getUserSubscription } from "@/lib/domain/subscription";
import { checkRateLimitAsync } from "@/lib/server/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { untypedFrom } from "@/lib/supabase/untyped-tables";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { user_id, score, played_seconds } = body;

    if (!user_id || user_id === "guest") {
      return NextResponse.json(
        { success: false, message: "Oyun puanı kaydetmek için Zigo Plus ile giriş yapmalısınız." },
        { status: 401 },
      );
    }

    const supabase = await createClient();
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user || authData.user.id !== user_id) {
      return NextResponse.json(
        { success: false, message: "Yetkisiz işlem. Oturum geçersiz." },
        { status: 401 },
      );
    }

    const rate = await checkRateLimitAsync(`game-finish:${authData.user.id}`, 30, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, message: "Çok sık oyun sonu isteği gönderildi." },
        { status: 429 },
      );
    }

    const subscription = await getUserSubscription(supabase, authData.user.id);
    const isAdmin = Boolean(subscription.isAdmin) || (await tryIsCurrentUserPlatformAdmin(supabase));
    if (!isAdmin && !subscription.isPremium) {
      return NextResponse.json(
        { success: false, message: "Oyun Salonunu kullanmak için Zigo Plus aboneliği gereklidir." },
        { status: 403 },
      );
    }

    const adminDb = createAdminClient();
    if (!adminDb) {
      return NextResponse.json({ success: false, message: "Sunucu yapılandırması eksik." }, { status: 503 });
    }

    const rawScore = typeof score === "number" ? score : Number(score);
    const safeScore = Number.isFinite(rawScore) && rawScore > 0 ? Math.min(Math.floor(rawScore), 250_000) : 0;

    const calculatedPoints = Math.floor(safeScore / 10);
    const requestedPoints = Math.min(100, calculatedPoints);

    const DAILY_XP_CAP = 300;
    const FINISH_COOLDOWN_MS = 15_000;
    const { turkeyHour, todayTR } = turkeyHourAndDate();

    const { data: user, error: userErr } = await adminDb
      .from("users")
      .select("role, total_points, game_xp_day, game_xp_today, last_game_xp_at")
      .eq("id", authData.user.id)
      .single();

    if (userErr || !user) {
      return NextResponse.json({ success: false, message: "Kullanıcı bulunamadı." }, { status: 404 });
    }

    if (!isAdmin && user.role === "student") {
      const limits = await resolveStudentGameLimits(authData.user.id);
      if (isNightBanActive(turkeyHour, limits)) {
        return NextResponse.json(
          { success: false, message: `Oyunlar ${limits.nightBanEndLabel} - ${limits.nightBanStartLabel} saatleri arasında aktif.` },
          { status: 403 },
        );
      }
      const { data: usage } = await untypedFrom(adminDb, "game_daily_usage")
        .select("seconds_played")
        .eq("user_id", authData.user.id)
        .eq("date", todayTR)
        .maybeSingle();
      if (Number(usage?.seconds_played ?? 0) >= limits.dailyLimitMinutes * 60) {
        return NextResponse.json(
          { success: false, message: `Günlük ${limits.dailyLimitMinutes} dakikalık oyun süren doldu.` },
          { status: 429 },
        );
      }
    }

    let awardedPoints = 0;
    const xpToday = user.game_xp_day === todayTR ? (user.game_xp_today ?? 0) : 0;
    const lastAt = user.last_game_xp_at ? new Date(user.last_game_xp_at).getTime() : 0;
    const cooling = Date.now() - lastAt < FINISH_COOLDOWN_MS;

    if (!cooling && xpToday < DAILY_XP_CAP) {
      awardedPoints = Math.max(0, Math.min(requestedPoints, DAILY_XP_CAP - xpToday));
    }

    if (awardedPoints > 0 || !cooling) {
      const currentPoints = user.total_points || 0;
      const { data: updatedRows, error: updateErr } = await adminDb
        .from("users")
        .update({
          total_points: currentPoints + awardedPoints,
          game_xp_day: todayTR,
          game_xp_today: xpToday + awardedPoints,
          last_game_xp_at: new Date().toISOString(),
        })
        .eq("id", authData.user.id)
        .eq("total_points", currentPoints)
        .select("id");
      if (updateErr) {
        return NextResponse.json({ success: false, message: "Puan kaydedilemedi." }, { status: 500 });
      }
      if (!updatedRows || updatedRows.length === 0) {
        awardedPoints = 0;
      }
    }

    if (!isAdmin && user.role === "student" && played_seconds && typeof played_seconds === "number" && played_seconds > 0) {
      const safeSeconds = Math.min(Math.floor(played_seconds), 900);
      if (safeSeconds > 0) {
        await (adminDb as unknown as {
          rpc: (fn: string, args: Record<string, string | number>) => Promise<{ error: unknown }>;
        }).rpc("increment_game_seconds", {
          p_user_id: authData.user.id,
          p_date: todayTR,
          p_seconds: safeSeconds,
        });
      }
    }

    return NextResponse.json(
      { success: true, message: "Skor kaydedildi.", score: safeScore, xp_awarded: awardedPoints },
      { status: 200 },
    );
  } catch (error) {
    console.error("[Mini Game Finish] API Hatası:", error);
    return NextResponse.json(
      { success: false, message: "Skor kaydedilirken bir hata oluştu." },
      { status: 400 },
    );
  }
}

