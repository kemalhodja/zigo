import { NextResponse } from "next/server";

import { tryIsCurrentUserPlatformAdmin } from "@/lib/domain/admin";
import { isNightBanActive, turkeyHourAndDate } from "@/lib/domain/game-limits";
import { resolveStudentGameLimits } from "@/lib/domain/game-limits-server";
import { getCurrentProfile } from "@/lib/domain/profiles";
import { getUserSubscription } from "@/lib/domain/subscription";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { untypedFrom } from "@/lib/supabase/untyped-tables";

/**
 * GET /api/games/check-limit
 * Abonesiz: Oyun hakkı yok (0 dk).
 * Öğrenci Abone: gece yasağı (22:00–08:00) + günlük maks 120 dk (2 saat).
 * Admin / Öğretmen / Veli Abone: sınırsız erişim (abone değilse kilitli).
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);
    if (!profile) {
      return NextResponse.json(
        {
          allowed: false,
          reason: "unauthenticated",
          message: "Oyun Salonuna erişmek için giriş yapmalısınız.",
        },
        { status: 401 },
      );
    }

    const userId = profile.id;
    const subscription = await getUserSubscription(supabase, userId);
    const isAdmin = Boolean(subscription.isAdmin) || (await tryIsCurrentUserPlatformAdmin(supabase));
    if (!isAdmin && !subscription.isPremium) {
      return NextResponse.json(
        {
          allowed: false,
          reason: "subscription_required",
          message: "Oyun Salonuna erişmek için Zigo Plus aboneliği gereklidir.",
        },
        { status: 403 },
      );
    }

    if (isAdmin || profile.role !== "student") {
      return NextResponse.json({
        allowed: true,
        unlimited: true,
        dailyLimitMinutes: null,
      });
    }

    const admin = createAdminClient() ?? supabase;
    const limits = await resolveStudentGameLimits(userId);
    const { turkeyHour, todayTR } = turkeyHourAndDate();

    if (isNightBanActive(turkeyHour, limits)) {
      return NextResponse.json({
        allowed: false,
        reason: "night_ban",
        message: `Oyunlar ${limits.nightBanEndLabel} - ${limits.nightBanStartLabel} saatleri arasında aktif.`,
        turkeyHour,
        activeHours: `${limits.nightBanEndLabel} – ${limits.nightBanStartLabel}`,
      });
    }

    const { data: usage } = await untypedFrom(admin, "game_daily_usage")
      .select("seconds_played")
      .eq("user_id", userId)
      .eq("date", todayTR)
      .maybeSingle();

    const secondsPlayed = Number(usage?.seconds_played ?? 0);
    const limitSeconds = limits.dailyLimitMinutes * 60;
    const remaining = Math.max(0, limitSeconds - secondsPlayed);

    if (secondsPlayed >= limitSeconds) {
      return NextResponse.json({
        allowed: false,
        reason: "daily_limit",
        message: `Günlük ${limits.dailyLimitMinutes} dakikalık oyun süren doldu. Yarın devam edebilirsin! 🌙`,
        secondsPlayed,
        limitSeconds,
        remaining: 0,
      });
    }

    return NextResponse.json({
      allowed: true,
      secondsPlayed,
      limitSeconds,
      remaining,
      remainingMinutes: Math.ceil(remaining / 60),
      dailyLimitMinutes: limits.dailyLimitMinutes,
      activeHours: `${limits.nightBanEndLabel} – ${limits.nightBanStartLabel}`,
    });
  } catch (error) {
    console.error("[check-limit]", error);
    return NextResponse.json(
      {
        allowed: false,
        reason: "error_fallback",
        message: "Oyun erişimi şu anda doğrulanamadı. Lütfen tekrar deneyin.",
      },
      { status: 500 },
    );
  }
}
