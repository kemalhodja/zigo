import type { SupabaseClient } from "@supabase/supabase-js";

import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";
import type { SubscriptionTier } from "@/lib/supabase/database.types";

export type UserSubscription = {
  tier: SubscriptionTier;
  isPremium: boolean;
  isTrial?: boolean;
  trialDaysRemaining?: number;
  isAdmin?: boolean;
  isUnlimited?: boolean;
};

/**
 * Kullanıcının abonelik durumunu döndürür.
 *
 * DÖRT KAYNAĞI birden kontrol eder — herhangi biri true ise isPremium=true:
 *  0. platform_admins tablosu → Platform adminleri her zaman sınırsız Zigo Plus sahibidir
 *  1. user_subscriptions tablosu (tier = 'zigo_plus' VEYA status = 'active' / 'trialing')
 *     - Multi-row toleranslı: Tekil satır hatası (PGRST116) vermez, son kayıtları tarar.
 *     - Hem current_period_end hem de expires_at sütunlarını kontrol eder.
 *  2. users.is_premium = true (admin grant / mobil satın alma / Stripe webhook)
 *  3. Kayıt denemesi (tüm roller için 30 gün)
 *
 * Admin (Service Role) client kullanır — RLS hiçbir zaman aboneliği gizleyemez.
 */
export async function getUserSubscription(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<UserSubscription> {
  // Admin client: RLS'yi tamamen bypass eder.
  const db = createAdminClient() ?? supabase;

  // ── Kaynak 0: platform_admins (Sınırsız Admin Zigo Plus) ─────────────────
  try {
    const { data: adminRow, error: adminErr } = await db
      .from("platform_admins")
      .select("user_id")
      .eq("user_id", userId)
      .maybeSingle();

    if (!adminErr && adminRow?.user_id) {
      return {
        tier: "zigo_plus",
        isPremium: true,
        isTrial: false,
        trialDaysRemaining: 0,
        isAdmin: true,
        isUnlimited: true,
      };
    }
  } catch {
    // Mocked clients or missing table fallback
  }

  // ── Kaynak 1: user_subscriptions tablosu ─────────────────────────────────
  try {
    const { data: subs, error } = await (db.from("user_subscriptions") as unknown as {
      select: (cols: string) => {
        eq: (col: string, val: string) => {
          order: (col2: string, opts: { ascending: boolean }) => {
            limit: (n: number) => Promise<{
              data: Array<{
                tier?: string | null;
                status?: string | null;
                stripe_subscription_id?: string | null;
                trial_ends_at?: string | null;
                current_period_end?: string | null;
                expires_at?: string | null;
              }> | null;
              error: unknown;
            }>;
          };
        };
      };
    })
      .select("*")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false })
      .limit(5);

    if (!error && Array.isArray(subs) && subs.length > 0) {
      const now = Date.now();
      const inactiveStatuses = new Set(["unpaid", "incomplete", "incomplete_expired", "revoked", "expired"]);
      const activeSub = subs.find((sub) => {
        const normalizedStatus = sub.status?.trim().toLowerCase() ?? "";
        if (inactiveStatuses.has(normalizedStatus)) return false;

        const isPlusTier = sub.tier === "zigo_plus";
        const isActiveStatus = normalizedStatus === "active" || normalizedStatus === "trialing";
        if (!isPlusTier && !isActiveStatus) return false;

        const rawEnd = sub.current_period_end || sub.expires_at;
        if (!rawEnd) return false;
        const periodEnd = new Date(rawEnd);
        return !Number.isNaN(periodEnd.getTime()) && periodEnd.getTime() > now;
      });

      if (activeSub) {
        const rawEnd = activeSub.current_period_end || activeSub.expires_at;
        const endMs = rawEnd ? new Date(rawEnd).getTime() : 0;
        const trialEndMs = activeSub.trial_ends_at ? new Date(activeSub.trial_ends_at).getTime() : 0;
        const normalizedStatus = activeSub.status?.trim().toLowerCase() ?? "";
        const isTrialRow =
          normalizedStatus === "trialing" ||
          (!activeSub.stripe_subscription_id &&
            trialEndMs > 0 &&
            endMs > 0 &&
            Math.abs(trialEndMs - endMs) < 60_000);

        if (isTrialRow) {
          const trialDaysRemaining = Math.max(
            0,
            Math.ceil((Math.max(trialEndMs, endMs) - now) / (1000 * 60 * 60 * 24)),
          );
          return { tier: "zigo_plus", isPremium: true, isTrial: true, trialDaysRemaining };
        }

        return { tier: "zigo_plus", isPremium: true, isTrial: false, trialDaysRemaining: 0 };
      }
    }
  } catch {
    // Hata varsa diğer kaynaklara geç
  }

  // ── Kaynak 1.5: google_play_purchases tablosu ────────────────────────────
  try {
    const { data: gpPurchases, error: gpErr } = await (db.from("google_play_purchases") as unknown as {
      select: (cols: string) => {
        eq: (col: string, val: string) => {
          order: (col2: string, opts: { ascending: boolean }) => {
            limit: (n: number) => Promise<{
              data: Array<{
                expiry_time?: string | null;
              }> | null;
              error: unknown;
            }>;
          };
        };
      };
    })
      .select("expiry_time")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(5);

    if (!gpErr && Array.isArray(gpPurchases) && gpPurchases.length > 0) {
      const now = Date.now();
      const activeGp = gpPurchases.find((gp) => {
        if (!gp.expiry_time) return false;
        const expTime = new Date(gp.expiry_time);
        return !Number.isNaN(expTime.getTime()) && expTime.getTime() > now;
      });

      if (activeGp) {
        return { tier: "zigo_plus", isPremium: true, isTrial: false, trialDaysRemaining: 0 };
      }
    }
  } catch {
    // Hata varsa diğer kaynaklara geç
  }

  // ── Kaynak 2 + Trial: users tablosu (is_premium & created_at) ────────────
  let hasProfileCreatedAt = false;
  try {
    const { data: user } = await db
      .from("users")
      .select("is_premium, ad_free_until, created_at, role")
      .eq("id", userId)
      .maybeSingle();

    // users.is_premium = true → admin grant, mobil IAP veya webhook senkronu
    // Süresi dolmuşsa (ad_free_until geçmişteyse) erişim verme.
    if (user?.is_premium === true) {
      const adFreeUntil = (user as { ad_free_until?: string | null }).ad_free_until;
      if (!adFreeUntil) {
        return { tier: "zigo_plus", isPremium: true, isTrial: false, trialDaysRemaining: 0 };
      }
      const expMs = new Date(adFreeUntil).getTime();
      if (!Number.isNaN(expMs) && expMs > Date.now()) {
        return { tier: "zigo_plus", isPremium: true, isTrial: false, trialDaysRemaining: 0 };
      }
    }

    // Kayıt denemesi: Tüm roller için 30 gün (1 ay) tam özellikli ücretsiz deneme
    if (user?.created_at) {
      hasProfileCreatedAt = true;
      const createdTime = new Date(user.created_at).getTime();
      if (!Number.isNaN(createdTime)) {
        const diffDays = Math.floor(Math.max(0, Date.now() - createdTime) / (1000 * 60 * 60 * 24));
        const trialLimit = 30;
        if (diffDays >= 0 && diffDays < trialLimit) {
          const trialDaysRemaining = Math.max(0, trialLimit - diffDays);
          return {
            tier: "zigo_plus",
            isPremium: true,
            isTrial: true,
            trialDaysRemaining,
          };
        }
      }
    }
  } catch {
    // Continue to Auth metadata fallback; default return remains free tier (fail-closed)
  }

  // ── Kaynak 3: Auth fallback (yalnızca users.created_at yoksa) ─────────────
  if (!hasProfileCreatedAt) try {
    const admin = createAdminClient();
    if (admin) {
      const { data: authData } = await admin.auth.admin.getUserById(userId);
      if (authData?.user?.created_at) {
        const createdTime = new Date(authData.user.created_at).getTime();
        if (!Number.isNaN(createdTime)) {
          const diffDays = Math.floor(Math.max(0, Date.now() - createdTime) / (1000 * 60 * 60 * 24));
          const trialLimit = 30;
          if (diffDays >= 0 && diffDays < trialLimit) {
            const trialDaysRemaining = Math.max(0, trialLimit - diffDays);
            return {
              tier: "zigo_plus",
              isPremium: true,
              isTrial: true,
              trialDaysRemaining,
            };
          }
        }
      }
    }
  } catch {
    // Silent
  }

  return { tier: "free", isPremium: false, isTrial: false, trialDaysRemaining: 0 };
}

export function canAccessAdvancedAnalytics(subscription: UserSubscription) {
  return subscription.isPremium;
}

export function canAccessCustomStudyPlans(subscription: UserSubscription) {
  return subscription.isPremium;
}
