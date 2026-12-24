import { hasBankTransferConfigured } from "@/lib/domain/bank-transfer";
import { hasStripeConfigured } from "@/lib/domain/billing";
import { getBillingPlatformMessage, isWebCheckoutAllowedForRequest } from "@/lib/domain/billing-platform";
import { hasPaytrConfigured } from "@/lib/domain/paytr";
import { getServerLocale } from "@/lib/i18n/server";
import { hasGooglePlayConfigured } from "@/lib/server/google-play";

export async function GET(request: Request) {
  const webCheckout = isWebCheckoutAllowedForRequest(request);
  const locale = await getServerLocale();

  return Response.json({
    data: {
      webCheckout,
      playStoreBilling: true,
      stripeConfigured: hasStripeConfigured(),
      message: getBillingPlatformMessage(locale),
      bankTransferConfigured: hasBankTransferConfigured(),
      paytrConfigured: hasPaytrConfigured(),
      googlePlayConfigured: hasGooglePlayConfigured(),
    },
  });
}
