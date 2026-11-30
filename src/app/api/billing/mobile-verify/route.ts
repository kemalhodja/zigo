import { NextResponse } from "next/server";

import { getCurrentProfile } from "@/lib/domain/profiles";
import { areSubscriptionProductsCompatible } from "@/lib/domain/subscription-plans";
import { verifyAppleSubscription } from "@/lib/server/apple-iap";
import { resolveTargetPackageName, verifyGooglePlaySubscription } from "@/lib/server/google-play";
import { checkRateLimitAsync } from "@/lib/server/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const adminDb = createAdminClient();
    if (!adminDb) {
      return NextResponse.json({ error: "Satın alma kaydı için sunucu yapılandırması eksik." }, { status: 503 });
    }
    const profile = await getCurrentProfile(supabase);

    if (!profile) {
      return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
    }

    const rateLimit = await checkRateLimitAsync(`billing-mobile-verify:${profile.id}`, 10, 60_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Çok sık doğrulama isteği gönderildi. Lütfen biraz bekleyin.", code: "RATE_LIMITED" },
        { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } },
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      planId?: string;
      platform?: "android" | "ios";
      productId?: string;
      purchaseToken?: string;
      orderId?: string;
      packageName?: string;
    };

    if (!body.purchaseToken) {
      return NextResponse.json({ error: "Satın alma fişi / token eksik." }, { status: 400 });
    }

    const token = body.purchaseToken.trim();
    if (
      token.startsWith("sandbox_") ||
      token.startsWith("dummy_") ||
      token.startsWith("test_")
    ) {
      return NextResponse.json({ error: "Geçersiz veya test amaçlı satın alma fişi/tokenı." }, { status: 400 });
    }

    const { data: existingPurchase } = await adminDb
      .from("google_play_purchases")
      .select("user_id")
      .eq("purchase_token", token)
      .maybeSingle();
    if (existingPurchase && existingPurchase.user_id !== profile.id) {
      return NextResponse.json({ error: "Bu satın alma fişi başka bir hesaba bağlı." }, { status: 409 });
    }

    const planId = body.planId || body.productId || "zigo-plus-student-monthly";
    const now = new Date();
    let expiresAt: string;
    let resolvedOrderId: string | null = body.orderId ?? null;

    if (body.platform === "ios") {
      if (!process.env.APPLE_IAP_SHARED_SECRET) {
        return NextResponse.json(
          { error: "Sunucu hatası: App Store paylaşılan sır (shared secret) yapılandırılmamış." },
          { status: 500 },
        );
      }
      try {
        const verified = await verifyAppleSubscription(token);
        if (
          verified.productId &&
          !areSubscriptionProductsCompatible(verified.productId, body.productId || planId)
        ) {
          return NextResponse.json({ error: "Satın alınan ürün seçilen planla eşleşmiyor." }, { status: 400 });
        }
        expiresAt = verified.expiryTime;
        if (new Date(expiresAt).getTime() <= now.getTime()) {
          return NextResponse.json({ error: "App Store aboneliğinin süresi dolmuş." }, { status: 400 });
        }
        if (verified.transactionId) {
          resolvedOrderId = verified.transactionId;
        }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Bilinmeyen hata";
        return NextResponse.json(
          { error: `App Store doğrulama hatası: ${message}` },
          { status: 400 },
        );
      }
    } else {
      try {
        const packageName = resolveTargetPackageName(body.packageName);
        const verified = await verifyGooglePlaySubscription(
          token,
          body.productId || planId,
          packageName,
        );

        const isCompatible =
          areSubscriptionProductsCompatible(verified.productId, body.productId || planId) ||
          areSubscriptionProductsCompatible(verified.basePlanId, planId);

        if (!verified.isValid || !verified.expiryTimeIso || !isCompatible) {
          return NextResponse.json({ error: "Google Play aboneliği doğrulanamadı veya planla eşleşmiyor." }, { status: 400 });
        }

        expiresAt = verified.expiryTimeIso;
        if (new Date(expiresAt).getTime() <= now.getTime()) {
          return NextResponse.json({ error: "Google Play aboneliğinin süresi dolmuş." }, { status: 400 });
        }

        if (verified.orderId) {
          resolvedOrderId = verified.orderId;
        }

        const { error: rpcError } = await adminDb.rpc("record_google_play_purchase", {
          p_user_id: profile.id,
          p_plan_id: verified.basePlanId || planId,
          p_product_id: verified.productId || body.productId || planId,
          p_purchase_token: token,
          p_order_id: resolvedOrderId ?? undefined,
          p_package_name: packageName,
          p_expiry_time: expiresAt,
        });
        if (rpcError) {
          console.warn("record_google_play_purchase RPC:", rpcError.message);
        }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Bilinmeyen hata";
        return NextResponse.json(
          { error: `Google Play doğrulama hatası: ${message}` },
          { status: 400 },
        );
      }
    }

    const { error: upsertErr } = await (adminDb.from("user_subscriptions") as unknown as {
      upsert: (data: Record<string, unknown>, opts: { onConflict: string }) => Promise<{ error: { message: string } | null }>;
    }).upsert(
      {
        user_id: profile.id,
        tier: "zigo_plus",
        current_period_end: expiresAt,
        updated_at: now.toISOString(),
      },
      { onConflict: "user_id" },
    );

    if (upsertErr) {
      console.warn("user_subscriptions upsert notice:", upsertErr.message);
    }

    await (adminDb.from("users") as unknown as { update: (data: Record<string, unknown>) => { eq: (col: string, val: string) => Promise<unknown> } })
      .update({
        is_premium: true,
        ad_free_until: expiresAt,
      })
      .eq("id", profile.id);

    return NextResponse.json({
      data: {
        success: true,
        message: `${body.platform === "ios" ? "App Store" : "Google Play"} satın almanız doğrulandı ve aboneliğiniz başlatıldı!`,
        expiresAt,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sunucu hatası" },
      { status: 500 },
    );
  }
}
