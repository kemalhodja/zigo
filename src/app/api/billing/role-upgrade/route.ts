import { NextResponse } from "next/server";
import Stripe from "stripe";

import { getSiteUrl } from "@/lib/domain/deploy-config";
import { getCurrentProfile } from "@/lib/domain/profiles";
import { isRegistrationAccountKind, resolveRegistrationAccount } from "@/lib/domain/registration-account";
import { checkRateLimitAsync } from "@/lib/server/rate-limit";
import { createAdminClient, hasServiceRoleEnv } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { looseRpc, untypedFrom } from "@/lib/supabase/untyped-tables";

function getStripeClient(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  return key ? new Stripe(key, { apiVersion: "2026-07-29.dahlia" }) : null;
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);

    if (!profile) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await checkRateLimitAsync(`billing-role-upgrade:${profile.id}`, 5, 60_000, {
      failOpenToLocal: true,
    });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Çok sık rol değişikliği talebi gönderildi. Bir dakika sonra tekrar deneyin.", code: "RATE_LIMITED" },
        { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } },
      );
    }

    const { accountKind, organizationType } = (await request.json().catch(() => ({}))) as {
      accountKind?: string;
      organizationType?: string;
    };

    if (!accountKind || !isRegistrationAccountKind(accountKind)) {
      return NextResponse.json({ error: "Geçersiz hesap türü." }, { status: 400 });
    }

    const resolvedAccount = resolveRegistrationAccount(accountKind);
    const targetRole = resolvedAccount.role;
    const targetOrganizationType =
      resolvedAccount.organizationType ?? (organizationType?.trim() || null);

    let requiresPayment = false;
    let requestId: string | null = null;
    let feeAmount = 500;

    const { data: subs } = await supabase
      .from("user_subscriptions")
      .select("current_period_end, tier")
      .eq("user_id", profile.id)
      .eq("tier", "zigo_plus")
      .order("updated_at", { ascending: false })
      .limit(1);

    if (subs && subs.length > 0 && subs[0].current_period_end) {
      const periodEnd = new Date(subs[0].current_period_end);
      const now = new Date();
      if (periodEnd > now) {
        const remainingDays = Math.ceil((periodEnd.getTime() - now.getTime()) / (1000 * 3600 * 24));
        const dailyRate = 500 / 30;
        feeAmount = Math.max(100, Math.floor(remainingDays * dailyRate));
      }
    }

    try {
      const { error } = await looseRpc(supabase, "update_own_account_kind", {
        next_role: targetRole,
        next_organization_type: targetOrganizationType || undefined,
      });

      if (error) {
        if (error.message.includes("ROLE_CHANGE_REQUIRES_PAYMENT")) {
          requiresPayment = true;
        } else {
          console.error("[billing/role-upgrade] update_own_account_kind failed:", error);
          return NextResponse.json({ error: "Hesap türü güncellenemedi." }, { status: 400 });
        }
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Unknown error";
      if (msg.includes("ROLE_CHANGE_REQUIRES_PAYMENT")) {
        requiresPayment = true;
      } else {
        console.error("[billing/role-upgrade] update_own_account_kind threw:", e);
        return NextResponse.json({ error: "Hesap türü güncellenemedi." }, { status: 400 });
      }
    }

    if (requiresPayment) {
      const { data: requestData, error: requestError } = await looseRpc<{ id?: string } | string>(
        supabase,
        "request_role_change",
        {
          next_role: targetRole,
          next_organization_type: targetOrganizationType,
        },
      );

      if (requestError) {
        console.error("[billing/role-upgrade] request_role_change failed:", requestError);
        return NextResponse.json({ error: "Rol değişim talebi oluşturulamadı." }, { status: 400 });
      }

      requestId =
        typeof requestData === "string"
          ? requestData
          : requestData && typeof requestData === "object" && "id" in requestData
            ? (requestData.id ?? null)
            : null;
      if (!requestId) {
        return NextResponse.json({ error: "Rol değişim talebi oluşturulamadı." }, { status: 500 });
      }

      const dbAdmin = (hasServiceRoleEnv() ? createAdminClient() : supabase)!;
      await untypedFrom(dbAdmin, "role_change_requests")
        .update({ fee_amount: feeAmount })
        .eq("id", requestId);

      const stripe = getStripeClient();
      if (!stripe) {
        return NextResponse.json(
          { error: "Stripe henüz yapılandırılmadı." },
          { status: 503 },
        );
      }

      const origin = getSiteUrl();
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ["card"],
        mode: "payment",
        customer_email: (await supabase.auth.getUser()).data.user?.email,
        client_reference_id: profile.id,
        line_items: [
          {
            price_data: {
              currency: "try",
              product_data: {
                name: "Zigo Rol Değişimi",
                description: `${profile.role} -> ${targetRole} geçiş ücreti`,
              },
              unit_amount: feeAmount * 100,
            },
            quantity: 1,
          },
        ],
        metadata: {
          roleChangeRequestId: requestId,
          userId: profile.id,
        },
        success_url: `${origin}/profile?upgrade_success=true`,
        cancel_url: `${origin}/profile?upgrade_canceled=true`,
      });

      await untypedFrom(dbAdmin, "role_change_requests")
        .update({ stripe_session_id: session.id })
        .eq("id", requestId);

      return NextResponse.json({
        requiresPayment: true,
        checkoutUrl: session.url,
      });
    }

    return NextResponse.json({
      success: true,
      message: "Rol başarıyla değiştirildi",
    });

  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sunucu hatası" },
      { status: 500 }
    );
  }
}
