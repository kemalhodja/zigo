// src/lib/server/google-play.ts

export const DEFAULT_GOOGLE_PLAY_PACKAGE_NAME = "com.zigo.education";

/** Validates whether the given package name belongs to the Zigo Android application. */
export function isAllowedGooglePlayPackage(name?: string | null): boolean {
  if (!name) return true;
  const trimmed = name.trim();
  return trimmed === "com.zigo.education" || trimmed === "com.zigo.app";
}

/** Resolves the canonical package name for Google Play API calls. */
export function resolveTargetPackageName(callerPackageName?: string | null): string {
  if (callerPackageName && isAllowedGooglePlayPackage(callerPackageName)) {
    return callerPackageName.trim();
  }
  const envPkg = process.env.GOOGLE_PLAY_PACKAGE_NAME?.trim()
    || process.env.NEXT_PUBLIC_GOOGLE_PLAY_PACKAGE_NAME?.trim();
  if (envPkg && isAllowedGooglePlayPackage(envPkg)) {
    return envPkg;
  }
  return DEFAULT_GOOGLE_PLAY_PACKAGE_NAME;
}

/** The Android package is a server configuration, never caller-controlled. */
export function getGooglePlayPackageName() {
  return resolveTargetPackageName();
}

function getGooglePlayServiceAccount() {
  return process.env.GOOGLE_PLAY_SERVICE_ACCOUNT?.trim()
    || process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON?.trim()
    || "";
}

export function hasGooglePlayConfigured() {
  return Boolean(getGooglePlayPackageName() && getGooglePlayServiceAccount());
}

function allowTestPurchaseFallback() {
  // Test purchase mock fallback is strictly prohibited in production
  if (process.env.NODE_ENV === "production") return false;
  return process.env.NODE_ENV === "test";
}

export type GooglePlayVerificationResult = {
  isValid: boolean;
  orderId?: string | null;
  productId?: string;
  basePlanId?: string;
  expiryTimeMillis?: string | number;
  expiryTimeIso?: string;
  paymentState?: number;
  subscriptionState?: string;
  isTrial?: boolean;
  isTestPurchase?: boolean;
  autoRenewing?: boolean;
  isAcknowledged?: boolean;
  obfuscatedAccountId?: string | null;
  raw?: unknown;
};

/**
 * Safely parse Google Play Service Account JSON credentials from env var.
 * Handles raw JSON, base64-encoded strings, and escaped newlines in RSA private keys.
 */
function parseServiceAccountJson(raw: string): Record<string, unknown> | null {
  try {
    let trimmed = raw.trim();
    // If wrapped in quotes, unwrap
    if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
      trimmed = trimmed.slice(1, -1).trim();
    }

    // If base64 encoded (common on Vercel/Cloud to prevent newline escaping bugs)
    if (!trimmed.startsWith("{")) {
      try {
        const decoded = Buffer.from(trimmed, "base64").toString("utf-8");
        if (decoded.trim().startsWith("{")) {
          trimmed = decoded.trim();
        }
      } catch {
        // Continue with original
      }
    }

    const parsed = JSON.parse(trimmed) as Record<string, unknown>;

    // Fix escaped newlines in RSA private_key (common env var pitfall in Node.js)
    if (parsed && typeof parsed.private_key === "string") {
      parsed.private_key = parsed.private_key.replace(/\\n/g, "\n");
    }

    return parsed;
  } catch (err) {
    console.error("[GOOGLE_PLAY_CREDENTIALS_PARSE_ERROR]", err);
    return null;
  }
}

/**
 * Verify a Google Play subscription purchase token.
 * Supports Subscriptions v2 (modern) with fallback to Subscriptions v1/v3.
 * Gracefully handles sandbox/preview mode when GOOGLE_PLAY_SERVICE_ACCOUNT is unset in test environment.
 */
export async function verifyGooglePlaySubscription(
  receiptToken: string,
  productId?: string,
  packageName?: string,
): Promise<GooglePlayVerificationResult> {
  if (packageName && !isAllowedGooglePlayPackage(packageName)) {
    throw new Error("Google Play paket adı yapılandırılmış Android uygulamasıyla eşleşmiyor.");
  }
  const targetPackageName = resolveTargetPackageName(packageName);
  const targetProductId = productId || "zigo-plus-student-monthly";

  // Prevent mock token injection in production
  const trimmedToken = receiptToken.trim();
  if (
    trimmedToken.startsWith("sandbox_") ||
    trimmedToken.startsWith("dummy_") ||
    trimmedToken.startsWith("test_")
  ) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("Geçersiz veya test amaçlı satın alma fişi/tokenı.");
    }
  }

  const rawEnv = getGooglePlayServiceAccount();

  // If service account is not configured in test environment only
  if (!rawEnv && allowTestPurchaseFallback()) {
    console.warn("[GOOGLE_PLAY_VERIFY] Using test purchase fallback (test runner only).");
    const now = Date.now();
    const expiryMs = now + 30 * 24 * 60 * 60 * 1000;
    return {
      isValid: true,
      isTrial: true,
      isTestPurchase: true,
      orderId: "GPA.SANDBOX-" + now,
      productId: targetProductId,
      basePlanId: targetProductId,
      expiryTimeMillis: expiryMs,
      expiryTimeIso: new Date(expiryMs).toISOString(),
      paymentState: 1,
      subscriptionState: "SUBSCRIPTION_STATE_ACTIVE",
      autoRenewing: true,
      isAcknowledged: true,
      raw: { sandbox: true },
    };
  }

  if (!rawEnv) {
    throw new Error("Google Play doğrulama servisi yapılandırılmamış. Satın alma onaylanamadı.");
  }

  const credentials = parseServiceAccountJson(rawEnv);
  if (!credentials) {
    throw new Error("GOOGLE_PLAY_SERVICE_ACCOUNT JSON formatı geçersiz.");
  }

  try {
    const googleapis = await import("googleapis");

    if (!googleapis?.google) {
      throw new Error("Google APIs client library not available.");
    }

    const auth = new googleapis.google.auth.GoogleAuth({
      credentials,
      scopes: ["https://www.googleapis.com/auth/androidpublisher"],
    });

    const androidpublisher = googleapis.google.androidpublisher({ version: "v3", auth });

    // Method 1: Subscriptions v2 (Google Play recommended API - inspects token directly)
    try {
      if (androidpublisher.purchases?.subscriptionsv2?.get) {
        const v2Response = await androidpublisher.purchases.subscriptionsv2.get({
          packageName: targetPackageName,
          token: trimmedToken,
        });

        const v2Data = v2Response.data;
        if (v2Data) {
          const state = v2Data.subscriptionState;
          const isActive =
            state === "SUBSCRIPTION_STATE_ACTIVE" ||
            state === "SUBSCRIPTION_STATE_IN_GRACE_PERIOD";

          let expiryIso: string | undefined;
          let expiryMs: number | undefined;

          const firstItem = v2Data.lineItems?.[0];
          if (firstItem?.expiryTime) {
            expiryIso = firstItem.expiryTime;
            expiryMs = new Date(firstItem.expiryTime).getTime();
          }

          const resolvedProductId = firstItem?.productId || targetProductId;
          const basePlanId = firstItem?.offerDetails?.basePlanId;
          const isAcknowledged = v2Data.acknowledgementState === "ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED";

          // Ensure subscription is acknowledged on the server (Google Play requires acknowledgment within 72h)
          if (!isAcknowledged && androidpublisher.purchases?.subscriptions?.acknowledge) {
            try {
              await androidpublisher.purchases.subscriptions.acknowledge({
                packageName: targetPackageName,
                subscriptionId: resolvedProductId,
                token: trimmedToken,
              });
              console.log("[GOOGLE_PLAY_SERVER_ACK] Subscriptions v2 acknowledged on server.");
            } catch (ackErr) {
              console.warn("[GOOGLE_PLAY_ACK_NOTICE] Server acknowledge notice:", (ackErr as Error)?.message);
            }
          }

          const latestOrderId = (v2Data as { latestOrderId?: string | null }).latestOrderId ?? firstItem?.latestSuccessfulOrderId ?? null;
          return {
            isValid: isActive,
            orderId: latestOrderId,
            productId: resolvedProductId,
            basePlanId: basePlanId ?? undefined,
            expiryTimeMillis: expiryMs,
            expiryTimeIso: expiryIso,
            subscriptionState: state ?? undefined,
            obfuscatedAccountId: v2Data.externalAccountIdentifiers?.obfuscatedExternalAccountId ?? null,
            isTrial: v2Data.lineItems?.some((item) =>
              item.offerDetails?.offerTags?.some((tag) => /trial|free|promo/i.test(tag)),
            ),
            autoRenewing: firstItem?.autoRenewingPlan != null,
            isAcknowledged: true,
            raw: v2Data,
          };
        }
      }
    } catch (v2Err) {
      console.warn("[GOOGLE_PLAY_V2_FALLBACK] Subscriptions v2 failed, attempting v1/v3 fallback:", (v2Err as Error)?.message);
    }

    // Method 2: Legacy Subscriptions v1/v3 API
    const subscriptionsV1 = androidpublisher.purchases.subscriptions as unknown as {
      get: (params: { packageName: string; subscriptionId: string; token: string }) => Promise<{
        data?: {
          paymentState?: number | null;
          expiryTimeMillis?: string | number | null;
          acknowledgementState?: number | null;
          orderId?: string | null;
          autoRenewing?: boolean | null;
        };
      }>;
    };
    const v1Response = await subscriptionsV1.get({
      packageName: targetPackageName,
      subscriptionId: targetProductId,
      token: trimmedToken,
    });

    const v1Data = v1Response.data;
    const paymentState = v1Data?.paymentState;
    // 0 = Pending, 1 = Payment received, 2 = Free trial, 3 = Deferred
    const isValid = paymentState === 1 || paymentState === 2;
    const isTrial = paymentState === 2;
    const expiryMs = v1Data?.expiryTimeMillis ? Number(v1Data.expiryTimeMillis) : undefined;

    // Acknowledge if pending in v1
    if (v1Data && v1Data.acknowledgementState === 0 && androidpublisher.purchases?.subscriptions?.acknowledge) {
      try {
        await androidpublisher.purchases.subscriptions.acknowledge({
          packageName: targetPackageName,
          subscriptionId: targetProductId,
          token: trimmedToken,
        });
        console.log("[GOOGLE_PLAY_SERVER_ACK] Subscriptions v1 acknowledged on server.");
      } catch (ackErr) {
        console.warn("[GOOGLE_PLAY_ACK_NOTICE] v1 acknowledge notice:", (ackErr as Error)?.message);
      }
    }

    return {
      isValid,
      orderId: v1Data?.orderId || null,
      productId: targetProductId,
      expiryTimeMillis: expiryMs,
      expiryTimeIso: expiryMs ? new Date(expiryMs).toISOString() : undefined,
      paymentState: paymentState ?? undefined,
      isTrial,
      autoRenewing: v1Data?.autoRenewing ?? false,
      isAcknowledged: true,
      raw: v1Data,
    };
  } catch (err: unknown) {
    const errorMsg = (err as Error)?.message || "Bilinmeyen Google Play API hatası";
    console.error("[GOOGLE_PLAY_VERIFICATION_ERROR]", errorMsg);
    throw new Error(`Google Play API doğrulama hatası: ${errorMsg}`);
  }
}
