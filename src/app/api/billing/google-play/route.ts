import { NextResponse } from "next/server";
import { z } from "zod";

import { activateZigoPlus } from "@/lib/domain/billing";
import { shouldBlockSelfServeOrgCheckout } from "@/lib/domain/organization-sales";
import { getCurrentProfile, parseOrganizationType } from "@/lib/domain/profiles";
import { getTrialDaysForRole } from "@/lib/domain/subscription-campaign";
import { areSubscriptionProductsCompatible } from "@/lib/domain/subscription-plans";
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

    if (shouldBlockSelfServeOrgCheckout(parseOrganizationType(profile.organization_type), body.planId)) {
      return NextResponse.json(
        {
          error: "Kurumsal abonelikler satış ekibi üzerinden açılır. WhatsApp ile kurumsal teklif alın.",
          code: "ORG_SALES_ASSISTED",
        },
        { status: 403 },
      );
    }

    if (body.packageName && !isAllowedGooglePlayPackage(body.packageName)) {
      return NextResponse.json({ error: "Geçersiz Android paket adı." }, { status: 400 });
    }
    const packageName = resolveTargetPackageName(body.packageName);

    const verifiedPurchase = await verifyGooglePlaySubscription(token, body.productId, packageName);
    if (!verifiedPurchase.isValid || !verifiedPurchase.expiryTimeIso) {
      return NextResponse.json({ error: "Google Play satın alımı doğrulanamadı." }, { status: 400 });
    }

    const isCompatible =
      areSubscriptionProductsCompatible(verifiedPurchase.productId, body.productId) ||
      areSubscriptionProductsCompatible(verifiedPurchase.basePlanId, body.planId);

    if (!isCompatible) {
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

    // 1. Record Google Play Purchase via service-role RPC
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

    // 2. Direct Sync with user_subscriptions table (valid schema: user_id, tier, current_period_end, updated_at)
    const dbClient = adminDb;
    const { error: upsertErr } = await untypedFrom(dbClient, "user_subscriptions").upsert(
      {
        user_id: profile.id,
        tier: "zigo_plus",
        current_period_end: finalExpiryTime,
        updated_at: now.toISOString(),
      },
      { onConflict: "user_id" },
    );

    if (upsertErr) {
      console.error("[GOOGLE_PLAY_SUBSCRIPTION_SYNC_ERROR]", upsertErr.message);
      return NextResponse.json(
        { error: "Abonelik kaydı güncellenemedi. Lütfen tekrar deneyin." },
        { status: 500 },
      );
    }

    // 2.5 Ensure backup row in google_play_purchases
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

    // 3. Activate Zigo Plus across users, user_subscriptions, and RPC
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
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
