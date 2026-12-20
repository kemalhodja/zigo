import { NextResponse } from "next/server";

import { areSubscriptionProductsCompatible } from "@/lib/domain/subscription-plans";
import {
  isAllowedGooglePlayPackage,
  resolveTargetPackageName,
  verifyGooglePlaySubscription,
} from "@/lib/server/google-play";
import { checkRateLimitAsync } from "@/lib/server/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * POST /api/subscriptions/verify
 * Body: { receipt?: string; purchaseToken?: string; productId: string; packageName?: string }
 */
export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
    }

    const rateLimit = await checkRateLimitAsync(`subscriptions-verify:${user.id}`, 10, 60_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Çok sık abonelik doğrulama isteği gönderildi." },
        { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } },
      );
    }

    const adminDb = createAdminClient();
    if (!adminDb) {
      return NextResponse.json({ error: "Sunucu yapılandırması eksik." }, { status: 503 });
    }

    const body = await req.json().catch(() => ({}));
    const token = String(body.receipt || body.purchaseToken || "").trim();
    const productId = String(body.productId || body.planId || "zigo-plus-student-monthly").trim();

    if (!token || !productId) {
      return NextResponse.json({ error: "receipt (veya purchaseToken) ve productId gerekli" }, { status: 400 });
    }

    if (token.startsWith("sandbox_") || token.startsWith("dummy_") || token.startsWith("test_")) {
      return NextResponse.json({ error: "Geçersiz veya test amaçlı satın alma fişi/tokenı." }, { status: 400 });
    }

    const { data: existingPurchase } = await adminDb
      .from("google_play_purchases")
      .select("user_id")
      .eq("purchase_token", token)
      .maybeSingle();
    if (existingPurchase && existingPurchase.user_id !== user.id) {
      return NextResponse.json({ error: "Bu satın alma fişi başka bir hesaba bağlı." }, { status: 409 });
    }

    if (body.packageName && !isAllowedGooglePlayPackage(body.packageName)) {
      return NextResponse.json({ error: "Geçersiz Android paket adı." }, { status: 400 });
    }
    const packageName = resolveTargetPackageName(body.packageName);

    const verification = await verifyGooglePlaySubscription(token, productId, packageName);

    const isCompatible =
      areSubscriptionProductsCompatible(verification.productId, productId) ||
      areSubscriptionProductsCompatible(verification.basePlanId, productId);

    if (!verification.isValid || !verification.expiryTimeIso || !isCompatible) {
      return NextResponse.json({ error: "Google Play aboneliği doğrulanamadı veya seçilen planla eşleşmiyor." }, { status: 400 });
    }

    const now = new Date();
    const expiresAt = new Date(verification.expiryTimeIso);
    if (Number.isNaN(expiresAt.getTime()) || expiresAt <= now) {
      return NextResponse.json({ error: "Google Play aboneliğinin süresi dolmuş." }, { status: 400 });
    }

    const { error: rpcError } = await adminDb.rpc("record_google_play_purchase", {
      p_user_id: user.id,
      p_plan_id: verification.basePlanId || productId,
      p_product_id: verification.productId || productId,
      p_purchase_token: token,
      p_order_id: verification.orderId ?? undefined,
      p_package_name: packageName,
      p_expiry_time: expiresAt.toISOString(),
    });
    if (rpcError) {
      console.error("[SUBSCRIPTIONS_VERIFY_RPC_ERROR]", rpcError.message);
      const { error: backupErr } = await adminDb.from("google_play_purchases").upsert(
        {
          user_id: user.id,
          plan_id: verification.basePlanId || productId,
          product_id: verification.productId || productId,
          purchase_token: token,
          order_id: verification.orderId ?? null,
          package_name: packageName,
          expiry_time: expiresAt.toISOString(),
          verified_at: now.toISOString(),
        },
        { onConflict: "purchase_token" },
      );
      if (backupErr) {
        console.error("[SUBSCRIPTIONS_VERIFY_BACKUP_ERROR]", backupErr.message);
        return NextResponse.json({ error: "Satın alma kaydı oluşturulamadı." }, { status: 500 });
      }
    }

    const { error: subUpsertErr } = await (adminDb.from("user_subscriptions") as unknown as {
      upsert: (data: Record<string, unknown>, opts: { onConflict: string }) => Promise<{ error: { message: string } | null }>;
    }).upsert(
      {
        user_id: user.id,
        tier: "zigo_plus",
        current_period_end: expiresAt.toISOString(),
        updated_at: now.toISOString(),
      },
      { onConflict: "user_id" },
    );
    if (subUpsertErr) {
      console.error("[SUBSCRIPTIONS_VERIFY_SUB_UPSERT_ERROR]", subUpsertErr.message);
      return NextResponse.json({ error: "Abonelik kaydı güncellenemedi." }, { status: 500 });
    }

    const { error: userUpdateErr } = await (adminDb.from("users") as unknown as {
      update: (data: Record<string, unknown>) => { eq: (col: string, val: string) => Promise<{ error: { message: string } | null }> };
    })
      .update({ is_premium: true, ad_free_until: expiresAt.toISOString() })
      .eq("id", user.id);
    if (userUpdateErr) {
      console.error("[SUBSCRIPTIONS_VERIFY_USER_UPDATE_ERROR]", userUpdateErr.message);
      return NextResponse.json({ error: "Kullanıcı abonelik durumu güncellenemedi." }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      subscription: {
        productId: verification.productId || productId,
        started_at: now,
        expires_at: expiresAt,
        isTrial: verification.isTrial ?? false,
      },
    });
  } catch (err) {
    console.error("Verification error:", err);
    return NextResponse.json({ error: "Sunucu hatası veya doğrulama başarısız." }, { status: 500 });
  }
}
