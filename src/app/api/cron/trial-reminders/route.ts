import { NextResponse } from "next/server";

export const runtime = "edge";

import { isAuthorizedCronRequest } from "@/lib/server/cron-auth";
import { sendPushToUsers } from "@/lib/server/onesignal";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Vercel Cron Job — her gün 09:00 UTC (12:00 Türkiye) çalışır.
 * Tüm roller için 30 günlük (1 ay) ücretsiz deneme süresi boyunca
 * 14, 23, 27, 29. günlerde değer/indirim (ZIGO50 %50) hatırlatması,
 * 30. günde ise deneme bitiş bildirimi gönderir.
 */
export async function GET(request: Request) {
  const auth = isAuthorizedCronRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Admin client unavailable" }, { status: 503 });
  }

  const now = new Date();
  const results = {
    day14: { found: 0, pushed: 0 },
    day23: { found: 0, pushed: 0 },
    day27: { found: 0, pushed: 0 },
    day29: { found: 0, pushed: 0 },
    day30: { found: 0, pushed: 0 },
  };

  async function processDay(daysAgo: number, label: keyof typeof results) {
    const windowStart = new Date(now);
    windowStart.setDate(windowStart.getDate() - daysAgo);
    windowStart.setHours(windowStart.getHours() - 1);
    const windowEnd = new Date(now);
    windowEnd.setDate(windowEnd.getDate() - daysAgo);
    windowEnd.setHours(windowEnd.getHours() + 1);

    const { data: usersInWindow } = await admin!
      .from("users")
      .select("id, is_premium, role")
      .gte("created_at", windowStart.toISOString())
      .lte("created_at", windowEnd.toISOString());

    if (!usersInWindow || usersInWindow.length === 0) return;

    const alreadyPremiumUserIds = new Set(
      usersInWindow.filter((u) => u.is_premium === true).map((u) => u.id),
    );
    const windowIds = usersInWindow.map((u) => u.id).filter((id) => !alreadyPremiumUserIds.has(id));
    if (windowIds.length === 0) return;

    const { data: premiumCheck } = await (admin!
      .from("user_subscriptions") as unknown as {
      select: (cols: string) => {
        in: (col: string, vals: string[]) => Promise<{
          data: Array<{ user_id: string; tier?: string; status?: string }> | null;
        }>;
      };
    })
      .select("user_id, tier, status")
      .in("user_id", windowIds);

    const premiumIds = new Set(
      (premiumCheck ?? [])
        .filter((s) => s.tier === "zigo_plus" || s.status === "active")
        .map((s) => s.user_id),
    );
    const freeIds = windowIds.filter((id) => !premiumIds.has(id));

    results[label].found = freeIds.length;
    if (freeIds.length === 0) return;

    const daysLeft = Math.max(0, 30 - daysAgo);
    let title: string;
    let message: string;
    let kind: "trial_reminder" | "trial_expired" = "trial_reminder";

    if (daysAgo === 14) {
      title = "✨ İlk 14 gününü tamamladın — 16 gün daha ücretsiz!";
      message = "Zigo'daki serini ve notlarını koru; deneme bitmeden ZIGO50 ile %50 indirim hakkın açık.";
    } else if (daysAgo === 23) {
      title = "📅 1 aylık ücretsiz denemende son 7 gün!";
      message = "ZIGO50 ile %50 indirim penceresi kapanmadan Zigo Plus'a geçebilirsin.";
    } else if (daysAgo === 27) {
      title = "⏳ Son 3 gün! %50 indirim fırsatını kaçırma";
      message = "Deneme süren dolmadan ZIGO50 koduyla yarı fiyatına kesintisiz devam et.";
    } else if (daysAgo === 29) {
      title = "⏰ Yarın son gün! ZIGO50 %50 indirimin bitiyor";
      message = "Oyun salonu, dış ders bağlantıları ve tam özellikli Zigo Plus için bugün geç!";
    } else {
      kind = "trial_expired";
      title = "🎓 1 aylık ücretsiz deneme süren sona erdi";
      message = "Temel profil erişimin devam ediyor. Tam özellikler ve öğretmen araçları için Zigo Plus'a geçebilirsin!";
    }

    const pushPayload = {
      title,
      message,
      url: "/pricing",
      data: { kind, day: String(daysAgo), daysLeft: String(daysLeft) },
    };

    const inAppMessage = `${title} ${message}`;

    await sendPushToUsers(freeIds, pushPayload);

    const notifications = freeIds.map((userId) => ({
      user_id: userId,
      actor_id: userId,
      kind: "system" as const,
      message: inAppMessage,
    }));
    await admin!.from("notifications").insert(notifications);

    results[label].pushed = freeIds.length;
  }

  await processDay(14, "day14");
  await processDay(23, "day23");
  await processDay(27, "day27");
  await processDay(29, "day29");
  await processDay(30, "day30");

  return NextResponse.json({ ok: true, results });
}
