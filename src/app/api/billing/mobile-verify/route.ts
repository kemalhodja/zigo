import { NextResponse } from "next/server";

import { shouldBlockSelfServeOrgCheckout } from "@/lib/domain/organization-sales";
import { getCurrentProfile, parseOrganizationType } from "@/lib/domain/profiles";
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

    const rateLimit = await checkRateLimitAsync(`billing-mobile-verify:${profile.id}`, 10, 60_000, {
      failOpenToLocal: true,
    });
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
    if (shouldBlockSelfServeOrgCheckout(parseOrganizationType(profile.organization_type), planId)) {
      return NextResponse.json(
        {
          error: "Kurumsal abonelikler satış ekibi üzerinden açılır. WhatsApp ile kurumsal teklif alın.",
          code: "ORG_SALES_ASSISTED",
        },
        { status: 403 },
      );
    }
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
          const { data: existingIos } = await adminDb
            .from("google_play_purchases")
            .select("user_id")
            .eq("purchase_token", `ios:${verified.transactionId}`)
            .maybeSingle();
          if (existingIos && existingIos.user_id !== profile.id) {
            return NextResponse.json({ error: "Bu App Store satın alımı başka bir hesaba bağlı." }, { status: 409 });
          }
          const { error: iosRecordErr } = await adminDb.from("google_play_purchases").upsert(
            {
              user_id: profile.id,
              plan_id: planId,
              product_id: verified.productId || body.productId || planId,
              purchase_token: `ios:${verified.transactionId}`,
              order_id: verified.transactionId,
              package_name: "ios.appstore",
              expiry_time: expiresAt,
              verified_at: now.toISOString(),
            },
            { onConflict: "purchase_token" },
          );
          if (iosRecordErr) {
            console.error("[MOBILE_VERIFY_IOS_RECORD_ERROR]", iosRecordErr.message);
            return NextResponse.json({ error: "App Store satın alma kaydı oluşturulamadı." }, { status: 500 });
          }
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
          console.error("[MOBILE_VERIFY_RPC_ERROR]", rpcError.message);
          const { error: backupErr } = await adminDb.from("google_play_purchases").upsert(
            {
              user_id: profile.id,
              plan_id: verified.basePlanId || planId,
              product_id: verified.productId || body.productId || planId,
              purchase_token: token,
              order_id: resolvedOrderId ?? null,
              package_name: packageName,
              expiry_time: expiresAt,
              verified_at: now.toISOString(),
            },
            { onConflict: "purchase_token" },
          );
          if (backupErr) {
            console.error("[MOBILE_VERIFY_BACKUP_ERROR]", backupErr.message);
            return NextResponse.json({ error: "Satın alma kaydı oluşturulamadı." }, { status: 500 });
          }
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
      console.error("[MOBILE_VERIFY_SUBSCRIPTION_UPSERT_ERROR]", upsertErr.message);
      return NextResponse.json({ error: "Abonelik kaydı güncellenemedi." }, { status: 500 });
    }

    const { error: userUpdateErr } = await (adminDb.from("users") as unknown as { update: (data: Record<string, unknown>) => { eq: (col: string, val: string) => Promise<{ error: { message: string } | null }> } })
      .update({
        is_premium: true,
        ad_free_until: expiresAt,
      })
      .eq("id", profile.id);
    if (userUpdateErr) {
      console.error("[MOBILE_VERIFY_USER_UPDATE_ERROR]", userUpdateErr.message);
      return NextResponse.json({ error: "Kullanıcı abonelik durumu güncellenemedi." }, { status: 500 });
    }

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
