import { NextResponse } from "next/server";

import { getCurrentProfile } from "@/lib/domain/profiles";
import { captureServerEvent } from "@/lib/server/analytics";
import { checkRateLimitAsync } from "@/lib/server/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { asUntyped } from "@/lib/supabase/helpers";
import { createClient } from "@/lib/supabase/server";

const POMODORO_MIN_COOLDOWN_MINUTES = 20;
const POMODORO_MAX_DAILY_AWARDS = 6;
const POMODORO_XP = 50;

export async function POST() {
  try {
    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);

    if (!profile) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (profile.role !== "student") {
      return NextResponse.json({ error: "Sadece öğrenciler Pomodoro puanı kazanabilir." }, { status: 403 });
    }

    const rate = await checkRateLimitAsync(`pomodoro-xp:${profile.id}`, 12, 60 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Çok sık Pomodoro tamamlama isteği gönderildi. Lütfen biraz bekleyin." },
        { status: 429 },
      );
    }

    const adminSupabase = createAdminClient();
    if (!adminSupabase) {
      return NextResponse.json({ error: "Service role missing" }, { status: 500 });
    }

    const { data: rpcData, error: rpcError } = await asUntyped(adminSupabase).rpc(
      "complete_pomodoro_award",
      {
        p_user_id: profile.id,
        p_points: POMODORO_XP,
        p_daily_cap: POMODORO_MAX_DAILY_AWARDS,
        p_cooldown_minutes: POMODORO_MIN_COOLDOWN_MINUTES,
      },
    );

    if (rpcError) {
      console.error("[POMODORO_ATOMIC_RPC_ERROR]", rpcError.message);
      return NextResponse.json({ error: "Pomodoro puanı şu anda işlenemedi." }, { status: 500 });
    }

    const result = (Array.isArray(rpcData) ? rpcData[0] : rpcData) as {
      awarded?: boolean;
      reason?: string;
      total_points?: number;
    } | null;

    if (!result?.awarded) {
      if (result?.reason === "daily_cap") {
        return NextResponse.json(
          { error: "Günlük Pomodoro XP sınırına (300 XP) ulaştınız." },
          { status: 429 },
        );
      }
      if (result?.reason === "cooldown") {
        return NextResponse.json(
          { error: "Yeni Pomodoro XP kazanmak için en az 20 dakika odaklanmalısınız." },
          { status: 429 },
        );
      }
      return NextResponse.json({ error: "Pomodoro puanı eklenemedi." }, { status: 400 });
    }

    void captureServerEvent(profile.id, "pomodoro_completed", { minutes: 25 });

    return NextResponse.json({
      success: true,
      awardedXP: POMODORO_XP,
      totalPoints: result.total_points ?? 0,
    });
  } catch (error) {
    console.error("Pomodoro XP error:", error);
    return NextResponse.json({ error: "Puan eklenirken bir hata oluştu" }, { status: 500 });
  }
}
