import { NextResponse } from "next/server";

import { getCurrentProfile } from "@/lib/domain/profiles";
import { createAdminClient, hasServiceRoleEnv } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

function formatIstanbulDate(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export async function POST() {
  const supabase = await createClient();
  const profile = await getCurrentProfile(supabase);
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const today = formatIstanbulDate(now);
  const yesterday = formatIstanbulDate(new Date(now.getTime() - 24 * 60 * 60 * 1000));

  const currentStreak = profile.streak_days ?? 0;
  const lastActiveDate = profile.last_active_date ? profile.last_active_date.slice(0, 10) : null;

  if (lastActiveDate === today && currentStreak > 0) {
    return NextResponse.json({
      success: true,
      streakIncreased: false,
      streak: currentStreak,
      pointsAwarded: 0,
    });
  }

  const nextStreak = lastActiveDate === yesterday ? currentStreak + 1 : 1;
  const pointsAwarded = 10;
  const nextPoints = (profile.total_points ?? 0) + pointsAwarded;

  const db = (hasServiceRoleEnv() ? createAdminClient() : null) ?? supabase;
  const { error } = await db
    .from("users")
    .update({
      streak_days: nextStreak,
      last_active_date: today,
      total_points: nextPoints,
    })
    .eq("id", profile.id);

  if (error) {
    return NextResponse.json({ error: "Seri güncellenemedi." }, { status: 500 });
  }

  return NextResponse.json({
    success: true,
    streakIncreased: nextStreak > currentStreak || lastActiveDate !== today,
    streak: nextStreak,
    pointsAwarded,
  });
}
