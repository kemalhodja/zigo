import { NextResponse } from "next/server";
import { z } from "zod";

import { canUseDevBillingBypass } from "@/lib/domain/billing";
import {
  buildSponsorSalesWhatsAppUrl,
  shouldBlockSelfServeSponsorCheckout,
} from "@/lib/domain/organization-sales";
import { getCurrentProfile, parseOrganizationType } from "@/lib/domain/profiles";
import { activateSponsorBoost } from "@/lib/domain/sponsor-activation";
import {
  getSponsorGooglePlayProductId,
  getSponsorPricingOptions,
  isValidSponsorGooglePlayProduct,
  resolveSponsorCategory,
} from "@/lib/domain/sponsored-pricing";
import {
  isAllowedGooglePlayPackage,
  resolveTargetPackageName,
  verifyGooglePlaySubscription,
} from "@/lib/server/google-play";
import { checkRateLimitAsync } from "@/lib/server/rate-limit";
import { createClient } from "@/lib/supabase/server";

const sponsorCheckoutSchema = z.object({
  packageDays: z.union([z.literal(7), z.literal(30)]),
  headline: z.string().trim().min(3).max(120).optional(),
  purchaseToken: z.string().trim().min(5).optional(),
  productId: z.string().trim().min(3).max(80).optional(),
  packageName: z.string().trim().min(3).optional(),
});

const ALLOWED_ROLES = new Set([
  "teacher",
  "platform",
  "institution",
  "publisher",
  "education_institution",
  "education_platform",
]);

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);

    if (!profile) {
      return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
    }

    if (!ALLOWED_ROLES.has(profile.role || "")) {
      return NextResponse.json(
        {
          error:
            "Sponsorlu reklam vermek için öğretmen, kurum veya platform profiline sahip olmalısınız.",
        },
        { status: 403 },
      );
    }

    const rateLimit = await checkRateLimitAsync(`sponsor-google-play:${profile.id}`, 15, 10 * 60_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Çok fazla sponsorluk doğrulama isteği gönderildi. Lütfen biraz bekleyin." },
        {
          status: 429,
          headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
        },
      );
    }

    const body = sponsorCheckoutSchema.parse(await request.json().catch(() => ({})));
    const options = getSponsorPricingOptions(profile);
    const selectedOption = options.find((opt) => opt.days === body.packageDays);

    if (!selectedOption) {
      return NextResponse.json({ error: "Geçersiz sponsorluk paketi süresi." }, { status: 400 });
    }

    const category = resolveSponsorCategory(profile);
    const expectedProductId = getSponsorGooglePlayProductId(category, body.packageDays);
    const organizationType = parseOrganizationType(profile.organization_type);

    if (canUseDevBillingBypass()) {
      const result = await activateSponsorBoost(supabase, {
        userId: profile.id,
        fullName: profile.full_name,
        packageDays: body.packageDays,
        headline: body.headline,
        priceTry: selectedOption.priceTry,
      });

      return NextResponse.json({
        data: {
          success: true,
          mode: "dev_bypass",
          productId: expectedProductId,
          packageDays: body.packageDays,
          priceTry: selectedOption.priceTry,
          expiresAt: result.expiresAt,
          message: `${selectedOption.label} başarıyla aktifleştirildi! (${selectedOption.priceTry} TL · dev)`,
        },
      });
    }

    if (shouldBlockSelfServeSponsorCheckout(organizationType)) {
      const salesUrl = buildSponsorSalesWhatsAppUrl({
        organizationType,
        organizationName: profile.full_name,
        packageLabel: selectedOption.label,
        packageDays: body.packageDays,
      });
      return NextResponse.json(
        {
          error:
            "Kurumsal sponsorluk satış ekibi üzerinden açılır. WhatsApp ile teklif alın.",
          code: "ORG_SPONSOR_SALES_ASSISTED",
          data: { salesUrl },
        },
        { status: 403 },
      );
    }

    if (!body.purchaseToken) {
      return NextResponse.json(
        {
          error:
            "Sponsorlu reklam ödemeleri yalnızca Android uygulamasında Google Play üzerinden yapılır. Web ve iOS ödemeleri yakında açılacaktır.",
          code: "GOOGLE_PLAY_REQUIRED",
          data: {
            mode: "google_play_required",
            productId: expectedProductId,
            packageDays: body.packageDays,
            packageLabel: selectedOption.label,
            amountTry: selectedOption.priceTry,
          },
        },
        { status: 400 },
      );
    }

    const token = body.purchaseToken.trim();
    if (token.startsWith("sandbox_") || token.startsWith("dummy_") || token.startsWith("test_")) {
      return NextResponse.json(
        { error: "Geçersiz veya test amaçlı satın alma fişi/tokenı." },
        { status: 400 },
      );
    }

    if (body.packageName && !isAllowedGooglePlayPackage(body.packageName)) {
      return NextResponse.json({ error: "Geçersiz Android paket adı." }, { status: 400 });
    }

    const resolvedProductId = body.productId || expectedProductId;
    if (!isValidSponsorGooglePlayProduct(resolvedProductId, category, body.packageDays)) {
      return NextResponse.json(
        { error: "Satın alınan Google Play ürünü seçilen reklam paketiyle eşleşmiyor." },
        { status: 400 },
      );
    }

    const packageName = resolveTargetPackageName(body.packageName);
    const verifiedPurchase = await verifyGooglePlaySubscription(token, resolvedProductId, packageName);
    if (!verifiedPurchase.isValid) {
      return NextResponse.json(
        { error: "Google Play reklam ödemesi doğrulanamadı." },
        { status: 400 },
      );
    }

    const result = await activateSponsorBoost(supabase, {
      userId: profile.id,
      fullName: profile.full_name,
      packageDays: body.packageDays,
      headline: body.headline,
      priceTry: selectedOption.priceTry,
    });

    return NextResponse.json({
      data: {
        success: true,
        mode: "google_play",
        productId: resolvedProductId,
        orderId: verifiedPurchase.orderId ?? null,
        packageDays: body.packageDays,
        priceTry: selectedOption.priceTry,
        expiresAt: result.expiresAt,
        message: `${selectedOption.label} Google Play ödemenizle aktifleştirildi!`,
      },
    });
  } catch (error) {
    const message =
      error instanceof z.ZodError
        ? "Lütfen 7 veya 30 günlük geçerli bir paket seçin."
        : error instanceof Error
          ? error.message
          : "Sponsorluk işlemi tamamlanamadı.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
