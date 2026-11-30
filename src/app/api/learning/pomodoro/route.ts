import { NextResponse } from "next/server";

import { getCurrentProfile } from "@/lib/domain/profiles";
import { captureServerEvent } from "@/lib/server/analytics";
import { checkRateLimitAsync } from "@/lib/server/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const POMODORO_MIN_COOLDOWN_MS = 20 * 60 * 1000;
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

    const nowMs = Date.now();
    const istanbulStart = new Date(nowMs + 3 * 60 * 60 * 1000);
    istanbulStart.setUTCHours(0, 0, 0, 0);
    const dayStartIso = new Date(istanbulStart.getTime() - 3 * 60 * 60 * 1000).toISOString();

    const { data: recentEvents, error: historyError } = await adminSupabase
      .from("learning_events")
      .select("created_at")
      .eq("user_id", profile.id)
      .eq("action_type", "pomodoro_completed")
      .gte("created_at", dayStartIso)
      .order("created_at", { ascending: false })
      .limit(POMODORO_MAX_DAILY_AWARDS + 1);

    if (historyError) {
      return NextResponse.json({ error: "Pomodoro geçmişi kontrol edilemedi." }, { status: 500 });
    }

    const events = recentEvents ?? [];
    if (events.length >= POMODORO_MAX_DAILY_AWARDS) {
      return NextResponse.json(
        { error: "Günlük Pomodoro XP sınırına (300 XP) ulaştınız." },
        { status: 429 },
      );
    }

    const latestAt = events[0]?.created_at ? new Date(events[0].created_at).getTime() : 0;
    if (latestAt && nowMs - latestAt < POMODORO_MIN_COOLDOWN_MS) {
      return NextResponse.json(
        { error: "Yeni Pomodoro XP kazanmak için en az 20 dakika odaklanmalısınız." },
        { status: 429 },
      );
    }

    const { error: insertError } = await adminSupabase.from("learning_events").insert({
      user_id: profile.id,
      action_type: "pomodoro_completed",
      points_awarded: POMODORO_XP,
      target_id: crypto.randomUUID(),
    });

    if (insertError) {
      return NextResponse.json({ error: "Pomodoro aktivitesi kaydedilemedi." }, { status: 500 });
    }

    void captureServerEvent(profile.id, "pomodoro_completed", { minutes: 25 });

    const { data: latestProfile } = await adminSupabase
      .from("users")
      .select("total_points")
      .eq("id", profile.id)
      .single();

    const currentPoints = latestProfile?.total_points || 0;
    const newPoints = currentPoints + POMODORO_XP;

    const { error: updateError } = await adminSupabase
      .from("users")
      .update({ total_points: newPoints })
      .eq("id", profile.id);

    if (updateError) {
      throw updateError;
    }

    return NextResponse.json({ success: true, awardedXP: POMODORO_XP, totalPoints: newPoints });
  } catch (error) {
    console.error("Pomodoro XP error:", error);
    return NextResponse.json({ error: "Puan eklenirken bir hata oluştu" }, { status: 500 });
  }
}
