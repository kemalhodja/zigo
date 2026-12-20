import type { SupabaseClient } from "@supabase/supabase-js";

import { isLocalDemoSupabase } from "@/lib/domain/demo-env";
import { getSiteUrl } from "@/lib/domain/deploy-config";
import { parsePaytrMerchantOid } from "@/lib/domain/paytr";
import { ensureStripeCampaignCoupon } from "@/lib/domain/stripe-campaign-provision";
import {
  calculateDynamicPrice,
  getSubscriptionCampaignStripeCouponId,
  isSubscriptionCampaignActive,
} from "@/lib/domain/subscription-campaign";
import { findPlanGroup, resolveStripePriceId } from "@/lib/domain/subscription-plans";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database, SubscriptionTier } from "@/lib/supabase/database.types";
import { untypedFrom } from "@/lib/supabase/untyped-tables";

export function hasStripeConfigured() {
  if (process.env.STRIPE_SECRET_KEY?.trim() && process.env.STRIPE_PRICE_ID_ZIGO_PLUS?.trim()) {
    return true;
  }
  return Boolean(
    process.env.STRIPE_SECRET_KEY?.trim() &&
      resolveStripePriceId("zigo-plus-student-monthly"),
  );
}

export function canUseDevBillingBypass() {
  // A production deployment must never grant paid access through this route,
  // even when a configuration value was accidentally copied from development.
  if (process.env.NODE_ENV === "production") return false;
  return isLocalDemoSupabase() || process.env.ZIGO_BILLING_DEV_BYPASS === "true";
}

export async function createZigoPlusCheckoutSession(
  userId: string,
  email: string,
  planId = "zigo-plus-student-monthly",
  userCreatedAt?: string | Date | null,
) {
  const secret = process.env.STRIPE_SECRET_KEY?.trim();
  const priceId = resolveStripePriceId(planId);
  if (!secret || !priceId) {
    throw new Error("Stripe is not configured. Add STRIPE_SECRET_KEY and plan price IDs.");
  }

  const siteUrl = getSiteUrl();
  const cancelPath = findPlanGroup(planId, userCreatedAt)?.cancelPath ?? "/student?billing=cancelled";
  const body = new URLSearchParams({
    mode: "subscription",
    success_url: `${siteUrl}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${siteUrl}${cancelPath}`,
    "line_items[0][price]": priceId,
    "line_items[0][quantity]": "1",
    client_reference_id: userId,
    customer_email: email,
    "metadata[plan_id]": planId,
  });

  const role =
    planId.includes("teacher") ||
    planId.includes("institution") ||
    planId.includes("platform") ||
    planId.includes("publisher")
      ? "teacher"
      : null;
  const dynamicPricing = calculateDynamicPrice(100, userCreatedAt, new Date(), role);
  const discountPercent = dynamicPricing.discountPercent;

  // Her zaman deneme süresi içindeyse %50 indirim kuponunu uygula
  if (dynamicPricing.isWithinTrialWindow && dynamicPricing.trialDaysRemaining > 0) {
    try {
      await ensureStripeCampaignCoupon(secret);
    } catch {
      // Checkout can still proceed; coupon may already exist in Stripe.
    }
    const couponId = getSubscriptionCampaignStripeCouponId(50);
    if (couponId) {
      body.set("discounts[0][coupon]", couponId);
      body.set("metadata[campaign_id]", "zigo-trial-50");
      body.set("metadata[auto_discount]", "true");
    }

    body.set("subscription_data[trial_period_days]", dynamicPricing.trialDaysRemaining.toString());
  } else if (isSubscriptionCampaignActive()) {
    try {
      await ensureStripeCampaignCoupon(secret);
    } catch {
      // Checkout can still proceed; coupon may already exist in Stripe.
    }
    const couponId = getSubscriptionCampaignStripeCouponId(discountPercent);
    if (couponId) {
      body.set("discounts[0][coupon]", couponId);
      body.set("metadata[campaign_id]", dynamicPricing.isWithinTrialWindow ? "zigo-trial-50" : "zigo-standard-0");
    }

    if (dynamicPricing.trialDaysRemaining > 0) {
      body.set("subscription_data[trial_period_days]", dynamicPricing.trialDaysRemaining.toString());
    }
  }

  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });

  const payload = (await response.json()) as { id?: string; url?: string; error?: { message?: string } };
  if (!response.ok || !payload.url) {
    throw new Error(payload.error?.message ?? "Stripe checkout could not be created.");
  }

  return payload;
}

export async function activateZigoPlus(
  supabase: SupabaseClient<Database>,
  userId: string,
  options?: {
    stripeCustomerId?: string;
    stripeSubscriptionId?: string;
    currentPeriodEnd?: string;
  },
) {
  const db = createAdminClient() ?? supabase;
  const now = new Date();
  const periodEndIso =
    options?.currentPeriodEnd ??
    new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();

  // 1. Garantili update: users.is_premium = true (ad_free_until)
  const { error: usersErr } = await untypedFrom(db, "users")
    .update({ is_premium: true, ad_free_until: periodEndIso })
    .eq("id", userId);
  if (usersErr) {
    console.error("[activateZigoPlus] users.is_premium update failed:", usersErr.message);
    throw new Error(`Abonelik kullanıcı durumu güncellenemedi: ${usersErr.message}`);
  }

  // 2. Garantili upsert: user_subscriptions tablosu
  const { error: subErr } = await untypedFrom(db, "user_subscriptions").upsert(
    {
      user_id: userId,
      tier: "zigo_plus",
      stripe_customer_id: options?.stripeCustomerId ?? null,
      stripe_subscription_id: options?.stripeSubscriptionId ?? null,
      current_period_end: periodEndIso,
      updated_at: now.toISOString(),
    },
    { onConflict: "user_id" },
  );
  if (subErr) {
    console.error("[activateZigoPlus] user_subscriptions upsert failed:", subErr.message);
    throw new Error(`Abonelik kaydı güncellenemedi: ${subErr.message}`);
  }

  // 3. RPC çağrısı (varsa ve çalışırsa ek tetikleyiciler için)
  let rpcData: unknown = null;
  try {
    const { data, error } = await db.rpc("set_user_subscription_tier", {
      p_user_id: userId,
      p_tier: "zigo_plus" as SubscriptionTier,
      p_stripe_customer_id: options?.stripeCustomerId,
      p_stripe_subscription_id: options?.stripeSubscriptionId,
      p_current_period_end: periodEndIso,
    });
    if (error) {
      console.warn("activateZigoPlus RPC notice:", error.message);
    } else {
      rpcData = data;
    }
  } catch (err) {
    console.warn("activateZigoPlus RPC exception notice:", err);
  }

  return rpcData ?? { success: true };
}

export async function deactivateZigoPlus(supabase: SupabaseClient<Database>, userId: string) {
  const db = createAdminClient() ?? supabase;

  // Platform adminleri her zaman sınırsız Zigo Plus'a sahiptir; abonelikten düşürülemez.
  try {
    const { data: adminRow } = await db
      .from("platform_admins")
      .select("user_id")
      .eq("user_id", userId)
      .maybeSingle();
    if (adminRow?.user_id) {
      return { success: true, preservedAdminPlus: true };
    }
  } catch {
    // Non-critical
  }

  const now = new Date().toISOString();

  const { error: usersErr } = await untypedFrom(db, "users")
    .update({ is_premium: false, ad_free_until: now })
    .eq("id", userId);
  if (usersErr) {
    console.error("[deactivateZigoPlus] users update failed:", usersErr.message);
    throw new Error(`Abonelik iptal kullanıcı güncellemesi başarısız: ${usersErr.message}`);
  }

  const { error: subErr } = await untypedFrom(db, "user_subscriptions").upsert(
    {
      user_id: userId,
      tier: "free",
      current_period_end: now,
      updated_at: now,
    },
    { onConflict: "user_id" },
  );
  if (subErr) {
    console.error("[deactivateZigoPlus] user_subscriptions update failed:", subErr.message);
    throw new Error(`Abonelik iptal kaydı başarısız: ${subErr.message}`);
  }

  const { error: gpErr } = await db
    .from("google_play_purchases")
    .update({ expiry_time: now })
    .eq("user_id", userId)
    .gt("expiry_time", now);
  if (gpErr) {
    console.warn("[deactivateZigoPlus] google_play_purchases expiry sync notice:", gpErr.message);
  }

  try {
    await db.rpc("set_user_subscription_tier", {
      p_user_id: userId,
      p_tier: "free" as SubscriptionTier,
    });
  } catch {
    // Non-critical
  }

  return { success: true };
}

export async function activateZigoPlusFromPaytr(merchantOid: string) {
  const parsed = parsePaytrMerchantOid(merchantOid);
  if (!parsed) {
    throw new Error("Invalid PayTR merchant_oid.");
  }
  const admin = createAdminClient();
  if (!admin) {
    throw new Error("Service role required for PayTR subscription activation.");
  }

  const periodEndIso = new Date(
    Date.now() + parsed.intervalDays * 24 * 60 * 60 * 1000,
  ).toISOString();

  await activateZigoPlus(admin, parsed.userId, {
    currentPeriodEnd: periodEndIso,
  });

  return {
    userId: parsed.userId,
    interval: parsed.interval,
    currentPeriodEnd: periodEndIso,
  };
}
