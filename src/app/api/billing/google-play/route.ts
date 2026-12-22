import { NextResponse } from "next/server";
import { z } from "zod";

import { activateZigoPlus } from "@/lib/domain/billing";
import { shouldBlockSelfServeOrgCheckout } from "@/lib/domain/organization-sales";
import { getCurrentProfile, parseOrganizationType } from "@/lib/domain/profiles";
import { getTrialDaysForRole } from "@/lib/domain/subscription-campaign";
import {
  areSubscriptionProductsCompatible,
  isZigoSubscriptionProduct,
  resolveProfilePlanGroups,
} from "@/lib/domain/subscription-plans";
import {
  isAllowedGooglePlayPackage,
  resolveTargetPackageName,
  verifyGooglePlaySubscription,
} from "@/lib/server/google-play";
import { checkRateLimitAsync } from "@/lib/server/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { untypedFrom } from "@/lib/supabase/untyped-tables";

const googlePlaySchema = z.object({
  planId: z.string().trim().min(3).max(80).default("zigo-plus-student-monthly"),
  productId: z.string().trim().min(3).max(80).default("zigo-plus-student-monthly"),
  purchaseToken: z.string().trim().min(5),
  packageName: z.string().trim().min(3).optional(),
  offerToken: z.string().trim().optional().nullable(),
});

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);
    if (!profile) {
      return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
    }

    const rateLimit = await checkRateLimitAsync(`google-play-verify:${profile.id}`, 15, 10 * 60_000, {
      failOpenToLocal: true,
    });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Çok fazla abonelik doğrulama isteği gönderildi. Lütfen biraz bekleyin." },
        {
          status: 429,
          headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
        },
      );
    }

    const body = googlePlaySchema.parse(await request.json().catch(() => ({})));

    // Reject fake/test token injections in production
    const token = body.purchaseToken.trim();
    if (
      token.startsWith("sandbox_") ||
      token.startsWith("dummy_") ||
      token.startsWith("test_")
    ) {
      return NextResponse.json({ error: "Geçersiz veya test amaçlı satın alma fişi/tokenı." }, { status: 400 });
    }

    const organizationType = parseOrganizationType(profile.organization_type);
    if (shouldBlockSelfServeOrgCheckout(organizationType, body.planId)) {
      return NextResponse.json(
        {
          error: "Kurumsal abonelikler satış ekibi üzerinden açılır. WhatsApp ile kurumsal teklif alın.",
          code: "ORG_SALES_ASSISTED",
        },
        { status: 403 },
      );
    }

    // Google Play has already charged the user at this point. A plan/role mismatch must never block
    // activation (that leaves a paying user locked out); it is only logged for follow-up.
    const allowedPlanIds = new Set(
      resolveProfilePlanGroups(profile.role, false, organizationType, profile.created_at).flatMap((g) =>
        g.plans.map((p) => p.id),
      ),
    );
    const isGenericPlayId = body.planId === "zigo_plus" || body.planId === "zigo-plus";
    if (allowedPlanIds.size > 0 && !isGenericPlayId && !allowedPlanIds.has(body.planId)) {
      console.warn("[GOOGLE_PLAY_ROLE_PLAN_MISMATCH]", {
        userId: profile.id,
        role: profile.role,
        organizationType,
        planId: body.planId,
      });
    }

    if (body.packageName && !isAllowedGooglePlayPackage(body.packageName)) {
      return NextResponse.json({ error: "Geçersiz Android paket adı." }, { status: 400 });
    }
    const packageName = resolveTargetPackageName(body.packageName);

    const verifiedPurchase = await verifyGooglePlaySubscription(token, body.productId, packageName);
    if (verifiedPurchase.subscriptionState === "SUBSCRIPTION_STATE_PENDING") {
      console.warn("[GOOGLE_PLAY_PENDING]", { userId: profile.id, planId: body.planId });
      return NextResponse.json(
        {
          pending: true,
          error:
            "Ödemeniz Google Play tarafından onay bekliyor. Onaylandığında Zigo Plus otomatik açılır; birkaç dakika sonra 'Satın Alımları Geri Yükle' ile tekrar deneyebilirsiniz.",
        },
        { status: 202 },
      );
    }
    if (!verifiedPurchase.isValid || !verifiedPurchase.expiryTimeIso) {
      console.error("[GOOGLE_PLAY_NOT_VALID]", {
        userId: profile.id,
        planId: body.planId,
        productId: body.productId,
        state: verifiedPurchase.subscriptionState ?? null,
        paymentState: verifiedPurchase.paymentState ?? null,
        hasExpiry: Boolean(verifiedPurchase.expiryTimeIso),
      });
      return NextResponse.json({ error: "Google Play satın alımı doğrulanamadı." }, { status: 400 });
    }

    // Google's verified product is the source of truth. Accept any verified Zigo Plus product
    // even if the client-side plan selection differs (e.g. restore without basePlanId).
    const isCompatible =
      areSubscriptionProductsCompatible(verifiedPurchase.productId, body.productId) ||
      areSubscriptionProductsCompatible(verifiedPurchase.basePlanId, body.planId) ||
      isZigoSubscriptionProduct(verifiedPurchase.productId) ||
      isZigoSubscriptionProduct(verifiedPurchase.basePlanId);

    if (!isCompatible) {
      console.error("[GOOGLE_PLAY_PRODUCT_MISMATCH]", {
        userId: profile.id,
        requestedProductId: body.productId,
        requestedPlanId: body.planId,
        verifiedProductId: verifiedPurchase.productId ?? null,
        verifiedBasePlanId: verifiedPurchase.basePlanId ?? null,
      });
      return NextResponse.json({ error: "Satın alınan ürün seçilen planla eşleşmiyor." }, { status: 400 });
    }

    const resolvedProductId = verifiedPurchase.productId || body.productId;
    const resolvedPlanId = verifiedPurchase.basePlanId || body.planId;

    const now = new Date();
    const finalExpiryTime = verifiedPurchase.expiryTimeIso;
    if (new Date(finalExpiryTime).getTime() <= now.getTime()) {
      return NextResponse.json({ error: "Google Play aboneliğinin süresi dolmuş." }, { status: 400 });
    }
    const verifiedOrderId = verifiedPurchase.orderId ?? null;
    const isTrial = Boolean(verifiedPurchase.isTrial);

    const adminDb = createAdminClient();
    if (!adminDb) {
      return NextResponse.json({ error: "Satın alma kaydı için sunucu yapılandırması eksik." }, { status: 503 });
    }
    const { data: existingPurchase } = await adminDb
      .from("google_play_purchases")
      .select("user_id")
      .eq("purchase_token", token)
      .maybeSingle();
    if (existingPurchase && existingPurchase.user_id !== profile.id) {
      return NextResponse.json({ error: "Bu satın alma başka bir hesaba bağlı." }, { status: 409 });
    }

    // 1. Record Google Play Purchase FIRST via service-role RPC (with direct upsert fallback).
    // Fail BEFORE mutating user_subscriptions or users so state never partially activates.
    const { data: rpcData, error: rpcError } = await adminDb.rpc("record_google_play_purchase", {
      p_user_id: profile.id,
      p_plan_id: resolvedPlanId,
      p_product_id: resolvedProductId,
      p_purchase_token: token,
      p_order_id: verifiedOrderId ?? undefined,
      p_package_name: packageName,
      p_expiry_time: finalExpiryTime,
    });

    if (rpcError) {
      console.error("[GOOGLE_PLAY_RPC_ERROR] record_google_play_purchase failed:", rpcError.message);
    }

    const dbClient = adminDb;
    const { error: purchaseUpsertErr } = await untypedFrom(dbClient, "google_play_purchases").upsert(
      {
        user_id: profile.id,
        plan_id: resolvedPlanId,
        product_id: resolvedProductId,
        purchase_token: token,
        order_id: verifiedOrderId ?? null,
        package_name: packageName,
        expiry_time: finalExpiryTime,
        verified_at: now.toISOString(),
      },
      { onConflict: "purchase_token" },
    );
    if (purchaseUpsertErr) {
      console.error("[GOOGLE_PLAY_PURCHASE_BACKUP_ERROR]", purchaseUpsertErr.message);
      if (rpcError) {
        return NextResponse.json(
          { error: "Satın alma kaydı oluşturulamadı. Lütfen tekrar deneyin." },
          { status: 500 },
        );
      }
    }

    // 2. Activate Zigo Plus atomically across users, user_subscriptions, and RPC
    await activateZigoPlus(adminDb, profile.id, {
      currentPeriodEnd: finalExpiryTime,
    });

    return NextResponse.json({
      success: true,
      message: isTrial
        ? `Google Play Zigo Plus ${getTrialDaysForRole(profile.role)} günlük denemeniz ve aboneliğiniz aktifleştirildi!`
        : "Google Play Zigo Plus aboneliğiniz başarıyla aktifleştirildi!",
      data: {
        userId: profile.id,
        productId: resolvedProductId,
        planId: resolvedPlanId,
        status: "active",
        tier: "zigo_plus",
        isTrial,
        expiresAt: finalExpiryTime,
        rpcData,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Geçersiz Google Play satın alma verisi." }, { status: 400 });
    }
    const message = error instanceof Error ? error.message : "Google Play satın alma doğrulaması başarısız.";
    console.error("[GOOGLE_PLAY_VERIFY_FAILED]", message);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
