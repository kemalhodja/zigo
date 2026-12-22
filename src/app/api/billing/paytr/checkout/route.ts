import { NextResponse } from "next/server";
import { z } from "zod";

import { getBillingPlatformMessage, isWebCheckoutAllowedForRequest } from "@/lib/domain/billing-platform";
import { shouldBlockSelfServeOrgCheckout } from "@/lib/domain/organization-sales";
import {
  buildPaytrMerchantOid,
  createPaytrCheckoutToken,
  getPaytrConfig,
} from "@/lib/domain/paytr";
import { getCurrentProfile, parseOrganizationType } from "@/lib/domain/profiles";
import { SITE_URL } from "@/lib/domain/seo-indexing";
import { findPlanGroup } from "@/lib/domain/subscription-plans";
import { getServerLocale } from "@/lib/i18n/server";
import { captureServerEvent } from "@/lib/server/analytics";
import { checkRateLimitAsync } from "@/lib/server/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { untypedFrom } from "@/lib/supabase/untyped-tables";

const paytrCheckoutSchema = z.object({
  planId: z.string().trim().min(3).max(80).optional(),
});

function resolveClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || "127.0.0.1";
}

export async function POST(request: Request) {
  try {
    const config = getPaytrConfig();
    if (!config) {
      return NextResponse.json(
        { error: "PayTR henüz yapılandırılmadı (PAYTR_MERCHANT_ID/KEY/SALT eksik)." },
        { status: 503 },
      );
    }

    if (!isWebCheckoutAllowedForRequest(request)) {
      const locale = await getServerLocale();
      return NextResponse.json(
        { error: getBillingPlatformMessage(locale), code: "PLAY_STORE_BILLING_REQUIRED" },
        { status: 403 },
      );
    }

    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);
    if (!profile) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await checkRateLimitAsync(`paytr-checkout:${profile.id}`, 10, 60_000, {
      failOpenToLocal: true,
    });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Çok sık ödeme oturumu başlatıldı. Biraz sonra tekrar deneyin.", code: "RATE_LIMITED" },
        { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } },
      );
    }

    const body = paytrCheckoutSchema.parse(await request.json().catch(() => ({})));
    const defaultPlanId =
      profile.role === "teacher"
        ? "zigo-plus-teachers-monthly"
        : "zigo-plus-student-monthly";
    let planId = body.planId ?? defaultPlanId;

    const isTeacherPlan = planId.includes("teachers");
    const isInstitutionPlan =
      planId.includes("institution") || planId.includes("platform") || planId.includes("publisher");
    const isStudentOrParent = profile.role === "student" || profile.role === "parent";

    if (isStudentOrParent && (isTeacherPlan || isInstitutionPlan)) {
      const interval = planId.includes("yearly") ? "yearly" : "monthly";
      planId = `zigo-plus-student-${interval}`;
    } else if (profile.role === "teacher" && !isTeacherPlan && !isInstitutionPlan) {
      const interval = planId.includes("yearly") ? "yearly" : "monthly";
      planId = `zigo-plus-teachers-${interval}`;
    } else if (
      (profile.role === "education_institution" ||
        profile.role === "education_platform" ||
        profile.role === "publisher") &&
      !isInstitutionPlan
    ) {
      const interval = planId.includes("yearly") ? "yearly" : "monthly";
      if (profile.role === "education_platform") {
        planId = `zigo-plus-platform-${interval}`;
      } else if (profile.role === "publisher") {
        planId = `zigo-plus-publisher-${interval}`;
      } else {
        planId = `zigo-plus-educational-institutions-${interval}`;
      }
    }

    const planGroup = findPlanGroup(planId, profile.created_at);
    const selectedPlan = planGroup?.plans.find((p) => p.id === planId) ?? planGroup?.plans[0];
    if (!planGroup || !selectedPlan) {
      return NextResponse.json({ error: "Geçersiz abonelik planı." }, { status: 400 });
    }

    if (shouldBlockSelfServeOrgCheckout(parseOrganizationType(profile.organization_type), planId)) {
      return NextResponse.json(
        {
          error:
            "Kurumsal abonelikler satış ekibi üzerinden açılır. WhatsApp ile kurumsal teklif alın.",
          code: "ORG_SALES_ASSISTED",
        },
        { status: 403 },
      );
    }

    const interval: "monthly" | "yearly" = selectedPlan.interval === "yearly" ? "yearly" : "monthly";
    const amountTry = selectedPlan.priceTry;
    const paymentAmountKurus = Math.max(100, Math.round(amountTry * 100));

    const merchantOid = buildPaytrMerchantOid(profile.id, interval);
    const userIp = resolveClientIp(request);
    const userBasket = JSON.stringify([[`${planGroup.title} (${selectedPlan.intervalLabel})`, amountTry.toFixed(2), 1]]);
    const userBasketBase64 = Buffer.from(userBasket, "utf8").toString("base64");
    const noInstallment: "0" | "1" = "0";
    const maxInstallment = "0";
    const currency = "TL" as const;
    const testMode: "0" | "1" = process.env.PAYTR_TEST_MODE === "1" ? "1" : "0";

    const paytrToken = createPaytrCheckoutToken({
      merchantId: config.merchantId,
      merchantKey: config.merchantKey,
      merchantSalt: config.merchantSalt,
      userIp,
      merchantOid,
      email: profile.email,
      paymentAmountKurus,
      userBasketBase64,
      noInstallment,
      maxInstallment,
      currency,
      testMode,
    });

    const form = new URLSearchParams({
      merchant_id: config.merchantId,
      user_ip: userIp,
      merchant_oid: merchantOid,
      email: profile.email,
      payment_amount: String(paymentAmountKurus),
      paytr_token: paytrToken,
      user_basket: userBasketBase64,
      debug_on: "0",
      no_installment: noInstallment,
      max_installment: maxInstallment,
      user_name: profile.full_name || "Zigo Kullanıcısı",
      user_address: "Türkiye",
      user_phone: "05000000000",
      merchant_ok_url: `${SITE_URL}/billing/success?provider=paytr`,
      merchant_fail_url: `${SITE_URL}/pricing?paytr=failed`,
      timeout_limit: "30",
      currency,
      test_mode: testMode,
      lang: "tr",
    });

    const paytrRes = await fetch("https://www.paytr.com/odeme/api/get-token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString(),
      signal: AbortSignal.timeout(15_000),
    });

    const paytrData = (await paytrRes.json()) as {
      status?: string;
      token?: string;
      reason?: string;
    };

    if (!paytrRes.ok || paytrData.status !== "success" || !paytrData.token) {
      return NextResponse.json(
        { error: paytrData.reason || "PayTR ödeme oturumu başlatılamadı." },
        { status: 502 },
      );
    }

    const adminDb = createAdminClient();
    if (adminDb) {
      const { error: orderErr } = await untypedFrom(adminDb, "paytr_orders").insert({
        merchant_oid: merchantOid,
        user_id: profile.id,
        plan_id: planId,
        expected_amount_kurus: paymentAmountKurus,
        status: "pending",
      });
      if (orderErr) {
        console.error("[PAYTR_ORDER_INSERT_ERROR]", orderErr.message);
        return NextResponse.json(
          { error: "Ödeme siparişi kaydedilemedi. Lütfen tekrar deneyin." },
          { status: 500 },
        );
      }
    }

    void captureServerEvent(profile.id, "checkout_started", {
      plan_id: planId,
      provider: "paytr",
    });

    return NextResponse.json({
      data: {
        token: paytrData.token,
        iframeUrl: `https://www.paytr.com/odeme/guvenli/${paytrData.token}`,
        merchantOid,
        amountTry,
        planId,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Geçersiz PayTR checkout isteği." }, { status: 400 });
    }
    const message = error instanceof Error ? error.message : "PayTR checkout başlatılamadı.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
