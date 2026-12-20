import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { canUseDevBillingBypass } from "@/lib/domain/billing";
import { getSiteUrl } from "@/lib/domain/deploy-config";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";

export type CreatorSubscriptionSettings = {
  enabled: boolean;
  price: number;
  perks: string | null;
  currency: string;
};

export type CreatorSubscription = {
  id: string;
  creatorId: string;
  subscriberId: string;
  status: "active" | "cancelled" | "expired";
  pricePaid: number;
  currency: string;
  createdAt: string;
  expiresAt: string;
};

export type CreatorSubscriptionStats = {
  totalSubscribers: number;
  price: number;
  estimatedMonthlyRevenue: number;
};

export const DEFAULT_CREATOR_PERKS = [
  "👑 Özel Abone Rozeti (Yorumlarda ve profilinizde parıldayan mor rozet)",
  "📚 Abonelere Özel Ders İçerikleri (Soru çözümleri, ders notları, çalışma kağıtları)",
  "🎯 Öncelikli Soru Cevaplama & İletişim (Öğretmene/kuruma doğrudan soru sorma)",
  "💬 Abonelere Özel Soru & Tartışma Alanı (Yalnızca abonelerin katılabildiği etkileşim)",
];

/**
 * Checks whether a user has a content-creator role eligible for creator subscriptions:
 * - Teacher (Öğretmen)
 * - Publisher (Yayınevi)
 * - Education Platform (Eğitim Platformu)
 * - Education Institution (Eğitim Kurumu: kurs, okul, vb.)
 */
export function isEligibleCreator(
  role?: string | null,
  organizationType?: string | null,
): boolean {
  if (!role) return false;

  const validRoles = new Set([
    "teacher",
    "publisher",
    "education_platform",
    "education_institution",
  ]);

  if (validRoles.has(role)) return true;

  if (organizationType) {
    const validOrgTypes = new Set([
      "kurs",
      "okul",
      "egitim_kurumu",
      "egitim_platformu",
      "yayinevi",
    ]);
    if (validOrgTypes.has(organizationType)) return true;
  }

  return false;
}

export const updateCreatorSubscriptionSettingsSchema = z.object({
  enabled: z.boolean(),
  price: z
    .number()
    .min(0, "Abonelik fiyatı 0 TL'den az olamaz.")
    .max(10000, "Abonelik fiyatı 10.000 TL'den fazla olamaz."),
  perks: z.string().max(1000, "Ayrıcalıklar metni en fazla 1000 karakter olabilir.").optional().nullable(),
});

/**
 * Gets creator's subscription settings (enabled, price, perks).
 */
export async function getCreatorSubscriptionSettings(
  supabase: SupabaseClient<Database>,
  creatorId: string,
): Promise<CreatorSubscriptionSettings> {
  const db = createAdminClient() ?? supabase;

  try {
    const { data, error } = await (db.from("users") as unknown as {
      select: (cols: string) => {
        eq: (col: string, val: string) => {
          maybeSingle: () => Promise<{
            data: {
              creator_subscription_enabled?: boolean | null;
              creator_subscription_price?: number | null;
              creator_subscription_perks?: string | null;
              creator_subscription_currency?: string | null;
            } | null;
            error: unknown;
          }>;
        };
      };
    })
      .select("creator_subscription_enabled, creator_subscription_price, creator_subscription_perks, creator_subscription_currency")
      .eq("id", creatorId)
      .maybeSingle();

    if (error || !data) {
      return {
        enabled: false,
        price: 99.0,
        perks: DEFAULT_CREATOR_PERKS.join("\n"),
        currency: "TRY",
      };
    }

    return {
      enabled: Boolean(data.creator_subscription_enabled),
      price: Number(data.creator_subscription_price ?? 99.0),
      perks: data.creator_subscription_perks || DEFAULT_CREATOR_PERKS.join("\n"),
      currency: data.creator_subscription_currency || "TRY",
    };
  } catch {
    return {
      enabled: false,
      price: 99.0,
      perks: DEFAULT_CREATOR_PERKS.join("\n"),
      currency: "TRY",
    };
  }
}

/**
 * Updates creator's subscription settings.
 */
export async function updateCreatorSubscriptionSettings(
  supabase: SupabaseClient<Database>,
  input: z.infer<typeof updateCreatorSubscriptionSettingsSchema>,
): Promise<{ success: boolean; error?: string }> {
  const parsed = updateCreatorSubscriptionSettingsSchema.parse(input);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Giriş yapmanız gerekmektedir." };
  }

  const { data: userProfile } = await supabase
    .from("users")
    .select("role, organization_type")
    .eq("id", user.id)
    .maybeSingle();

  if (!isEligibleCreator(userProfile?.role, userProfile?.organization_type)) {
    return {
      success: false,
      error: "Yalnızca öğretmenler, yayınevleri ve eğitim kurumları abonelik başlatabilir.",
    };
  }

  try {
    const { error } = await (supabase.rpc as unknown as (
      name: string,
      args: Record<string, unknown>,
    ) => Promise<{ error: unknown }>)("update_creator_subscription_settings", {
      p_enabled: parsed.enabled,
      p_price: parsed.price,
      p_perks: parsed.perks ?? null,
    });

    if (error) {
      return { success: false, error: "Abonelik ayarları güncellenemedi." };
    }

    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Abonelik ayarları güncellenemedi.",
    };
  }
}

/**
 * Checks whether target user is an active subscriber of the given creator.
 */
export async function checkIsUserSubscribedToCreator(
  supabase: SupabaseClient<Database>,
  creatorId: string,
  userId?: string | null,
): Promise<boolean> {
  if (!userId || !creatorId || userId === creatorId) return false;

  const db = createAdminClient() ?? supabase;

  try {
    const { data: rpcData, error: rpcError } = await (db.rpc as unknown as (
      name: string,
      args: Record<string, unknown>,
    ) => Promise<{ data: boolean | null; error: unknown }>)(
      "is_creator_subscriber",
      {
        p_creator_id: creatorId,
        p_user_id: userId,
      },
    );

    if (!rpcError && typeof rpcData === "boolean") {
      return rpcData;
    }

    // Direct table query fallback
    const { data, error } = await (db as unknown as {
      from: (table: string) => {
        select: (cols: string) => {
          eq: (col: string, val: string) => {
            eq: (col2: string, val2: string) => {
              eq: (col3: string, val3: string) => {
                maybeSingle: () => Promise<{
                  data: { expires_at: string | null } | null;
                  error: unknown;
                }>;
              };
            };
          };
        };
      };
    })
      .from("creator_subscriptions")
      .select("expires_at")
      .eq("creator_id", creatorId)
      .eq("subscriber_id", userId)
      .eq("status", "active")
      .maybeSingle();

    if (error || !data) return false;
    if (!data.expires_at) return true;
    return new Date(data.expires_at).getTime() > Date.now();
  } catch {
    return false;
  }
}

async function notifyCreatorOfNewSubscriber(
  supabase: SupabaseClient<Database>,
  creatorId: string,
  subscriberId: string,
) {
  try {
    const db = createAdminClient() ?? supabase;
    await db.from("notifications").insert({
      user_id: creatorId,
      actor_id: subscriberId,
      kind: "system",
      message: "özel içeriklerinize abone oldu 👑",
    });
    const { sendSocialNotification } = await import("@/lib/server/onesignal");
    await sendSocialNotification(supabase, creatorId, subscriberId, "follow");
  } catch {
    // Best effort notification
  }
}

export async function activateCreatorSubscriptionAfterPayment(
  supabase: SupabaseClient<Database>,
  input: {
    creatorId: string;
    subscriberId: string;
    pricePaid: number;
    currency?: string;
    stripeCustomerId?: string;
    stripeSubscriptionId?: string;
    currentPeriodEnd?: string;
  },
): Promise<{ success: boolean; error?: string; subscriptionId?: string }> {
  if (!input.creatorId || !input.subscriberId || input.creatorId === input.subscriberId) {
    return { success: false, error: "Geçersiz abonelik bilgileri." };
  }

  const db = createAdminClient() ?? supabase;
  const expiresAt =
    input.currentPeriodEnd ??
    new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

  // Idempotency guard: avoid sending duplicate notifications when Stripe retries webhooks.
  let isAlreadyActiveSameSub = false;
  if (input.stripeSubscriptionId) {
    try {
      const { data: existing } = await (db as unknown as {
        from: (table: string) => {
          select: (cols: string) => {
            eq: (col: string, val: string) => {
              eq: (col2: string, val2: string) => {
                maybeSingle: () => Promise<{
                  data: { status?: string | null; stripe_subscription_id?: string | null; expires_at?: string | null } | null;
                  error: unknown;
                }>;
              };
            };
          };
        };
      })
        .from("creator_subscriptions")
        .select("status, stripe_subscription_id, expires_at")
        .eq("creator_id", input.creatorId)
        .eq("subscriber_id", input.subscriberId)
        .maybeSingle();

      if (
        existing &&
        existing.status === "active" &&
        existing.stripe_subscription_id === input.stripeSubscriptionId &&
        (!input.currentPeriodEnd || existing.expires_at === input.currentPeriodEnd)
      ) {
        isAlreadyActiveSameSub = true;
      }
    } catch {
      // Proceed with upsert
    }
  }

  const { data: upsertData, error: upsertErr } = await (db as unknown as {
    from: (table: string) => {
      upsert: (
        vals: Record<string, unknown>,
        opts: { onConflict: string },
      ) => {
        select: (cols: string) => {
          single: () => Promise<{ data: { id: string } | null; error: unknown }>;
        };
      };
    };
  })
    .from("creator_subscriptions")
    .upsert(
      {
        creator_id: input.creatorId,
        subscriber_id: input.subscriberId,
        status: "active",
        price_paid: input.pricePaid,
        currency: input.currency ?? "TRY",
        stripe_customer_id: input.stripeCustomerId ?? null,
        stripe_subscription_id: input.stripeSubscriptionId ?? null,
        updated_at: new Date().toISOString(),
        expires_at: expiresAt,
      },
      { onConflict: "creator_id,subscriber_id" },
    )
    .select("id")
    .single();

  if (upsertErr) {
    return { success: false, error: "Abonelik kaydı oluşturulamadı." };
  }

  if (!isAlreadyActiveSameSub) {
    await notifyCreatorOfNewSubscriber(supabase, input.creatorId, input.subscriberId);
  }
  return { success: true, subscriptionId: upsertData?.id };
}

export async function cancelCreatorSubscriptionByStripeId(
  supabase: SupabaseClient<Database>,
  stripeSubscriptionId: string,
): Promise<void> {
  if (!stripeSubscriptionId) return;
  const db = createAdminClient() ?? supabase;
  try {
    await (db as unknown as {
      from: (table: string) => {
        update: (vals: Record<string, unknown>) => {
          eq: (col: string, val: string) => Promise<{ error: unknown }>;
        };
      };
    })
      .from("creator_subscriptions")
      .update({
        status: "cancelled",
        updated_at: new Date().toISOString(),
      })
      .eq("stripe_subscription_id", stripeSubscriptionId);
  } catch {
    // Best effort cancellation sync
  }
}

/**
 * Subscribes user to creator using authoritative server-side pricing.
 * Paid subscriptions require Stripe Checkout in production unless local dev bypass is enabled.
 */
export async function subscribeToCreator(
  supabase: SupabaseClient<Database>,
  creatorId: string,
): Promise<{
  success: boolean;
  error?: string;
  subscriptionId?: string;
  requiresCheckout?: boolean;
  checkoutUrl?: string;
}> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Giriş yapmanız gerekmektedir." };
  }

  if (user.id === creatorId) {
    return { success: false, error: "Kendi kendinize abone olamazsınız." };
  }

  try {
    const db = createAdminClient() ?? supabase;
    const { data: creatorRow } = await db
      .from("users")
      .select("id, full_name, role, organization_type")
      .eq("id", creatorId)
      .maybeSingle();

    if (!creatorRow || !isEligibleCreator(creatorRow.role, creatorRow.organization_type)) {
      return { success: false, error: "Geçerli bir içerik üreticisi bulunamadı." };
    }

    const settings = await getCreatorSubscriptionSettings(supabase, creatorId);
    if (!settings.enabled) {
      return { success: false, error: "Bu üretici henüz abonelikleri aktif etmemiştir." };
    }

    const authoritativePrice = settings.price;

    if (authoritativePrice > 0 && !canUseDevBillingBypass()) {
      const secret = process.env.STRIPE_SECRET_KEY?.trim();
      if (!secret) {
        return {
          success: false,
          error: "Ödeme altyapısı yapılandırılmadığı için ücretli abonelik başlatılamıyor.",
        };
      }

      const siteUrl = getSiteUrl();
      const body = new URLSearchParams({
        mode: "subscription",
        success_url: `${siteUrl}/profile/${creatorId}?subscribed=1`,
        cancel_url: `${siteUrl}/profile/${creatorId}`,
        "line_items[0][price_data][currency]": (settings.currency || "TRY").toLowerCase(),
        "line_items[0][price_data][unit_amount]": String(Math.round(authoritativePrice * 100)),
        "line_items[0][price_data][recurring][interval]": "month",
        "line_items[0][price_data][product_data][name]": `${creatorRow.full_name} · Zigo Abonelik`,
        "line_items[0][quantity]": "1",
        client_reference_id: user.id,
        "metadata[kind]": "creator_subscription",
        "metadata[creator_id]": creatorId,
        "metadata[subscriber_id]": user.id,
        "metadata[creator_price]": String(authoritativePrice),
      });
      if (user.email) {
        body.set("customer_email", user.email);
      }

      const stripeResponse = await fetch("https://api.stripe.com/v1/checkout/sessions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secret}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body,
      });

      const sessionPayload = (await stripeResponse.json()) as {
        url?: string;
        error?: { message?: string };
      };
      if (!stripeResponse.ok || !sessionPayload.url) {
        return {
          success: false,
          error: sessionPayload.error?.message || "Ödeme oturumu başlatılamadı.",
        };
      }

      return {
        success: true,
        requiresCheckout: true,
        checkoutUrl: sessionPayload.url,
      };
    }

    // Free creator tier (0 TL) or local dev bypass
    return await activateCreatorSubscriptionAfterPayment(supabase, {
      creatorId,
      subscriberId: user.id,
      pricePaid: authoritativePrice,
      currency: settings.currency,
    });
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Abonelik başlatılamadı.",
    };
  }
}

/**
 * Cancels user's subscription to creator.
 */
export async function cancelCreatorSubscription(
  supabase: SupabaseClient<Database>,
  creatorId: string,
): Promise<{ success: boolean; error?: string }> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Giriş yapmanız gerekmektedir." };
  }

  try {
    const db = createAdminClient() ?? supabase;

    // Cancel the recurring Stripe subscription first so the user is not billed again.
    const { data: existingSub } = await (db as unknown as {
      from: (table: string) => {
        select: (cols: string) => {
          eq: (col: string, val: string) => {
            eq: (col2: string, val2: string) => {
              maybeSingle: () => Promise<{
                data: { stripe_subscription_id?: string | null } | null;
                error: unknown;
              }>;
            };
          };
        };
      };
    })
      .from("creator_subscriptions")
      .select("stripe_subscription_id")
      .eq("creator_id", creatorId)
      .eq("subscriber_id", user.id)
      .maybeSingle();

    const stripeSubId = existingSub?.stripe_subscription_id?.trim();
    const stripeSecret = process.env.STRIPE_SECRET_KEY?.trim();
    if (stripeSubId && stripeSecret) {
      const cancelRes = await fetch(
        `https://api.stripe.com/v1/subscriptions/${encodeURIComponent(stripeSubId)}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${stripeSecret}`,
          },
        },
      );
      if (!cancelRes.ok && cancelRes.status !== 404) {
        return {
          success: false,
          error: "Ödeme sağlayıcısındaki abonelik iptal edilemedi. Lütfen tekrar deneyin.",
        };
      }
    }

    const { data, error } = await (supabase.rpc as unknown as (
      name: string,
      args: Record<string, unknown>,
    ) => Promise<{ data: boolean | null; error: unknown }>)(
      "cancel_creator_subscription",
      {
        p_creator_id: creatorId,
      },
    );

    if (!error && data) {
      return { success: true };
    }

    await (db as unknown as {
      from: (table: string) => {
        update: (vals: Record<string, unknown>) => {
          eq: (col: string, val: string) => {
            eq: (col2: string, val2: string) => Promise<{ error: unknown }>;
          };
        };
      };
    })
      .from("creator_subscriptions")
      .update({
        status: "cancelled",
        updated_at: new Date().toISOString(),
      })
      .eq("creator_id", creatorId)
      .eq("subscriber_id", user.id);

    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Abonelik iptal edilemedi.",
    };
  }
}

/**
 * Gets creator's subscription statistics.
 */
export async function getCreatorSubscriptionStats(
  supabase: SupabaseClient<Database>,
  creatorId: string,
): Promise<CreatorSubscriptionStats> {
  const db = createAdminClient() ?? supabase;

  try {
    const { data: rpcData, error: rpcErr } = await (db.rpc as unknown as (
      name: string,
      args: Record<string, unknown>,
    ) => Promise<{
      data: {
        total_subscribers: number;
        price: number;
        estimated_monthly_revenue: number;
      } | null;
      error: unknown;
    }>)("get_creator_subscription_stats", { p_creator_id: creatorId });

    if (!rpcErr && rpcData) {
      return {
        totalSubscribers: rpcData.total_subscribers ?? 0,
        price: rpcData.price ?? 99.0,
        estimatedMonthlyRevenue: rpcData.estimated_monthly_revenue ?? 0,
      };
    }

    const settings = await getCreatorSubscriptionSettings(supabase, creatorId);
    const { count } = await (db as unknown as {
      from: (table: string) => {
        select: (cols: string, opts: { count: string; head: boolean }) => {
          eq: (col: string, val: string) => {
            eq: (col2: string, val2: string) => Promise<{ count: number | null }>;
          };
        };
      };
    })
      .from("creator_subscriptions")
      .select("id", { count: "exact", head: true })
      .eq("creator_id", creatorId)
      .eq("status", "active");

    const totalSubscribers = count ?? 0;
    return {
      totalSubscribers,
      price: settings.price,
      estimatedMonthlyRevenue: totalSubscribers * settings.price,
    };
  } catch {
    return {
      totalSubscribers: 0,
      price: 99.0,
      estimatedMonthlyRevenue: 0,
    };
  }
}

export type UserSubscribedCreatorItem = {
  subscriptionId: string;
  creatorId: string;
  creatorName: string;
  creatorAvatar: string | null;
  creatorRole: string;
  pricePaid: number;
  status: string;
  expiresAt: string | null;
};

/**
 * Gets creators that the user is actively subscribed to.
 */
export async function getUserSubscribedCreators(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<UserSubscribedCreatorItem[]> {
  const db = createAdminClient() ?? supabase;

  try {
    const { data, error } = await (db as unknown as {
      from: (table: string) => {
        select: (cols: string) => {
          eq: (col: string, val: string) => {
            eq: (col2: string, val2: string) => {
              order: (col3: string, opts: { ascending: boolean }) => Promise<{
                data: Array<{
                  id: string;
                  creator_id: string;
                  price_paid: number;
                  status: string;
                  expires_at: string | null;
                  creator?: {
                    id: string;
                    full_name: string;
                    avatar_url: string | null;
                    role: string;
                  } | null;
                }> | null;
                error: unknown;
              }>;
            };
          };
        };
      };
    })
      .from("creator_subscriptions")
      .select(`
        id,
        creator_id,
        price_paid,
        status,
        expires_at,
        creator:creator_id (
          id,
          full_name,
          avatar_url,
          role
        )
      `)
      .eq("subscriber_id", userId)
      .eq("status", "active")
      .order("created_at", { ascending: false });

    if (error || !data) return [];

    const now = Date.now();
    return data
      .filter((row) => !row.expires_at || new Date(row.expires_at).getTime() > now)
      .map((row) => ({
        subscriptionId: row.id,
        creatorId: row.creator_id,
        creatorName: row.creator?.full_name || "Öğretmen",
        creatorAvatar: row.creator?.avatar_url || null,
        creatorRole: row.creator?.role || "teacher",
        pricePaid: Number(row.price_paid || 0),
        status: row.status,
        expiresAt: row.expires_at,
      }));
  } catch {
    return [];
  }
}

export type CreatorSubscriberItem = {
  subscriptionId: string;
  subscriberId: string;
  subscriberName: string;
  subscriberAvatar: string | null;
  subscriberRole: string;
  pricePaid: number;
  createdAt: string;
  expiresAt: string | null;
};

/**
 * Gets list of active subscribers for the given creator.
 */
export async function getCreatorSubscribersList(
  supabase: SupabaseClient<Database>,
  creatorId: string,
): Promise<CreatorSubscriberItem[]> {
  const db = createAdminClient() ?? supabase;

  try {
    const { data, error } = await (db as unknown as {
      from: (table: string) => {
        select: (cols: string) => {
          eq: (col: string, val: string) => {
            eq: (col2: string, val2: string) => {
              order: (col3: string, opts: { ascending: boolean }) => Promise<{
                data: Array<{
                  id: string;
                  subscriber_id: string;
                  price_paid: number;
                  created_at: string;
                  expires_at: string | null;
                  subscriber?: {
                    id: string;
                    full_name: string;
                    avatar_url: string | null;
                    role: string;
                  } | null;
                }> | null;
                error: unknown;
              }>;
            };
          };
        };
      };
    })
      .from("creator_subscriptions")
      .select(`
        id,
        subscriber_id,
        price_paid,
        created_at,
        expires_at,
        subscriber:subscriber_id (
          id,
          full_name,
          avatar_url,
          role
        )
      `)
      .eq("creator_id", creatorId)
      .eq("status", "active")
      .order("created_at", { ascending: false });

    if (error || !data) return [];

    const now = Date.now();
    return data
      .filter((row) => !row.expires_at || new Date(row.expires_at).getTime() > now)
      .map((row) => ({
        subscriptionId: row.id,
        subscriberId: row.subscriber_id,
        subscriberName: row.subscriber?.full_name || "Öğrenci",
        subscriberAvatar: row.subscriber?.avatar_url || null,
        subscriberRole: row.subscriber?.role || "student",
        pricePaid: Number(row.price_paid || 0),
        createdAt: row.created_at,
        expiresAt: row.expires_at,
      }));
  } catch {
    return [];
  }
}
