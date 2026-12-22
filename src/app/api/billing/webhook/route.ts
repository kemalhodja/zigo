import { NextResponse } from "next/server";

import { activateZigoPlus, deactivateZigoPlus } from "@/lib/domain/billing";
import {
  activateCreatorSubscriptionAfterPayment,
  cancelCreatorSubscriptionByStripeId,
} from "@/lib/domain/creator-subscription";
import {
  activateSponsorBoost,
} from "@/lib/domain/sponsor-activation";
import type { SponsorPackageDuration } from "@/lib/domain/sponsored-pricing";
import {
  resolveUserIdByStripeSubscription,
  verifyStripeWebhookSignature,
} from "@/lib/domain/stripe-webhook";
import { createAdminClient } from "@/lib/supabase/admin";

type StripeEvent = {
  type?: string;
  data?: {
    object?: {
      id?: string;
      client_reference_id?: string;
      customer?: string;
      subscription?: string;
      current_period_end?: number;
      status?: string;
      metadata?: Record<string, string | undefined>;
      mode?: string;
    };
  };
};

function parseSponsorPackageDays(value: string | undefined): SponsorPackageDuration | null {
  if (value === "7" || value === "30") return Number(value) as SponsorPackageDuration;
  return null;
}

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!secret) {
    return NextResponse.json({ error: "Webhook secret missing." }, { status: 503 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Service role required." }, { status: 503 });
  }

  const payload = await request.text();
  const signature = request.headers.get("stripe-signature");

  if (!verifyStripeWebhookSignature(payload, signature, secret)) {
    return NextResponse.json({ error: "Invalid Stripe signature." }, { status: 400 });
  }

  let event: StripeEvent;
  try {
    event = JSON.parse(payload) as StripeEvent;
  } catch {
    return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
  }

  const object = event.data?.object;

  try {
    if (event.type === "checkout.session.completed" && object?.client_reference_id) {
      const kind = object.metadata?.kind;

      if (object.metadata?.roleChangeRequestId) {
        const adminTable = admin as unknown as {
          from: (table: string) => {
            update: (data: Record<string, unknown>) => {
              eq: (col: string, val: string) => Promise<{ error: { message: string } | null }>;
            };
          };
        };
        const { error: roleUpdateError } = await adminTable
          .from("role_change_requests")
          .update({ fee_paid: true, status: "paid" })
          .eq("id", object.metadata.roleChangeRequestId);
        if (roleUpdateError) {
          throw new Error(`Role change request update failed: ${roleUpdateError.message}`);
        }
      } else if (kind === "creator_subscription") {
        const creatorId = object.metadata?.creator_id?.trim();
        const subscriberId = object.metadata?.subscriber_id?.trim() || object.client_reference_id;
        const parsedPrice = Number(object.metadata?.creator_price ?? "99");
        if (!creatorId || !subscriberId) {
          throw new Error("Creator subscription checkout missing creator_id or subscriber_id.");
        }
        await activateCreatorSubscriptionAfterPayment(admin, {
          creatorId,
          subscriberId,
          pricePaid: Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : 99,
          stripeCustomerId: typeof object.customer === "string" ? object.customer : undefined,
          stripeSubscriptionId:
            typeof object.subscription === "string" ? object.subscription : undefined,
          currentPeriodEnd: object.current_period_end
            ? new Date(object.current_period_end * 1000).toISOString()
            : undefined,
        });
      } else if (kind === "sponsor_boost") {
        const packageDays = parseSponsorPackageDays(object.metadata?.package_days);
        if (!packageDays) {
          throw new Error("Sponsor checkout missing package_days.");
        }
        await activateSponsorBoost(admin, {
          userId: object.client_reference_id,
          fullName: object.metadata?.full_name?.trim() || "Sponsorlu Profil",
          packageDays,
          headline: object.metadata?.headline,
        });
      } else {
        const planIdMeta = object.metadata?.planId ?? object.metadata?.plan_id ?? "";
        const fallbackPeriodEnd =
          typeof planIdMeta === "string" && planIdMeta.includes("yearly")
            ? new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString()
            : undefined;
        await activateZigoPlus(admin, object.client_reference_id, {
          stripeCustomerId: typeof object.customer === "string" ? object.customer : undefined,
          stripeSubscriptionId:
            typeof object.subscription === "string" ? object.subscription : undefined,
          currentPeriodEnd: object.current_period_end
            ? new Date(object.current_period_end * 1000).toISOString()
            : fallbackPeriodEnd,
        });
      }
    }

    if (
      event.type === "customer.subscription.deleted" ||
      (event.type === "customer.subscription.updated" &&
        (object?.status === "canceled" ||
          object?.status === "unpaid" ||
          object?.status === "incomplete_expired"))
    ) {
      const subscriptionId = object?.id;
      const isCreatorSub = object?.metadata?.kind === "creator_subscription";

      if (subscriptionId && isCreatorSub) {
        await cancelCreatorSubscriptionByStripeId(admin, subscriptionId);
      } else {
        if (subscriptionId) {
          await cancelCreatorSubscriptionByStripeId(admin, subscriptionId);
        }
        const userId = subscriptionId
          ? await resolveUserIdByStripeSubscription(admin, subscriptionId)
          : null;
        if (userId) {
          await deactivateZigoPlus(admin, userId);
        }
      }
    }

    if (
      event.type === "customer.subscription.updated" &&
      object?.status === "active" &&
      object.id &&
      object?.metadata?.kind !== "creator_subscription"
    ) {
      const userId = await resolveUserIdByStripeSubscription(admin, object.id);
      if (userId) {
        await activateZigoPlus(admin, userId, {
          stripeCustomerId: typeof object.customer === "string" ? object.customer : undefined,
          stripeSubscriptionId: object.id,
          currentPeriodEnd: object.current_period_end
            ? new Date(object.current_period_end * 1000).toISOString()
            : undefined,
        });
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Webhook handler failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  return NextResponse.json({ received: true });
}
