import { NextResponse } from "next/server";

import { getCurrentProfile } from "@/lib/domain/profiles";
import { getUserSubscription } from "@/lib/domain/subscription";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * GET /api/subscriptions/status
 *
 * Aktif oturum açmış kullanıcının Zigo Plus abonelik durumunu döndürür.
 * Oturum açmamış ziyaretçiler veya abonesiz kullanıcılar için isSubscriber: false döner.
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const [profile, authResult] = await Promise.all([
      getCurrentProfile(supabase),
      supabase.auth.getUser().catch(() => ({ data: { user: null } })),
    ]);

    const userId = profile?.id ?? authResult.data?.user?.id ?? null;
    if (!userId) {
      return NextResponse.json({
        isSubscriber: false,
        tier: "free",
        isTrial: false,
        trialDaysRemaining: 0,
        isAdmin: false,
        isUnlimited: false,
        role: null,
        organizationType: null,
        userCreatedAt: null,
        periodEnd: null,
        provider: null,
      });
    }

    const sub = await getUserSubscription(supabase, userId);
    let periodEnd: string | null = null;
    let provider: string | null = null;

    if (sub.isPremium && !sub.isTrial && !sub.isAdmin) {
      try {
        const admin = createAdminClient() ?? supabase;
        const now = Date.now();
        const [{ data: gp }, { data: subRow }] = await Promise.all([
          admin
            .from("google_play_purchases")
            .select("expiry_time")
            .eq("user_id", userId)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle(),
          admin
            .from("user_subscriptions")
            .select("current_period_end, stripe_subscription_id")
            .eq("user_id", userId)
            .maybeSingle(),
        ]);

        if (gp?.expiry_time && new Date(gp.expiry_time).getTime() > now) {
          periodEnd = gp.expiry_time;
          provider = "google_play";
        } else if (subRow?.current_period_end) {
          periodEnd = subRow.current_period_end;
          provider = subRow.stripe_subscription_id ? "stripe" : "bank_transfer";
        }
      } catch {
        // Non-fatal metadata lookup
      }
    }

    return NextResponse.json({
      isSubscriber: Boolean(sub.isPremium),
      tier: sub.tier,
      isTrial: Boolean(sub.isTrial),
      trialDaysRemaining: sub.trialDaysRemaining ?? 0,
      isAdmin: Boolean(sub.isAdmin),
      isUnlimited: Boolean(sub.isUnlimited || sub.isAdmin),
      role: profile?.role ?? null,
      organizationType: profile?.organization_type ?? null,
      userCreatedAt: profile?.created_at ?? authResult.data?.user?.created_at ?? null,
      periodEnd,
      provider,
    });
  } catch (err) {
    console.error("GET /api/subscriptions/status error:", err);
    return NextResponse.json(
      {
        isSubscriber: false,
        tier: "free",
        isTrial: false,
        trialDaysRemaining: 0,
        isAdmin: false,
        isUnlimited: false,
        role: null,
        organizationType: null,
        userCreatedAt: null,
        periodEnd: null,
        provider: null,
      },
      { status: 200 },
    );
  }
}
