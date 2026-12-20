import { NextResponse } from "next/server";

import { exportUserData } from "@/lib/domain/account-compliance";
import { getCurrentProfile } from "@/lib/domain/profiles";
import { checkRateLimitAsync } from "@/lib/server/rate-limit";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);
    if (!profile) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rate = await checkRateLimitAsync(`account-export:${profile.id}`, 5, 60 * 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Çok sık veri dışa aktarma isteği gönderdiniz. Lütfen daha sonra tekrar deneyin." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
      );
    }

    const baseData = await exportUserData(supabase);

    // Extended KVKK export: lesson_requests and subscriptions personal data
    const [lessonRequestsResult, subscriptionsResult] = await Promise.allSettled([
      supabase
        .from("lesson_requests" as never)
        .select("id, created_at, status, message_body, sender_id, receiver_id, child_profile_id")
        .or(`sender_id.eq.${profile.id},receiver_id.eq.${profile.id}`)
        .order("created_at", { ascending: false })
        .limit(500),
      supabase
        .from("user_subscriptions" as never)
        .select("user_id, tier, current_period_end, updated_at")
        .eq("user_id", profile.id)
        .order("updated_at", { ascending: false })
        .limit(50),
    ]);

    const lesson_requests =
      lessonRequestsResult.status === "fulfilled" ? (lessonRequestsResult.value.data ?? []) : [];
    const subscriptions =
      subscriptionsResult.status === "fulfilled" ? (subscriptionsResult.value.data ?? []) : [];

    return NextResponse.json({
      data: {
        ...baseData,
        lesson_requests,
        subscriptions,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Export failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
