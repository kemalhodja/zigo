// src/lib/server/apple-iap.ts

/**
 * Verify an Apple App Store purchase receipt.
 *
 * @param receiptData Base64 encoded receipt string returned by StoreKit/Capacitor.
 * @returns Object containing the verified expiryTime string.
 */
export async function verifyAppleSubscription(
  receiptData: string,
): Promise<{ expiryTime: string; productId?: string; transactionId?: string }> {
  const sharedSecret = process.env.APPLE_IAP_SHARED_SECRET;

  async function queryApple(url: string) {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        "receipt-data": receiptData,
        password: sharedSecret || undefined,
      }),
    });
    return response.json() as Promise<{
      status: number;
      receipt?: { bundle_id?: string };
      latest_receipt_info?: Array<{
        expires_date_ms?: string;
        product_id?: string;
        original_transaction_id?: string;
        transaction_id?: string;
        cancellation_date_ms?: string;
      }>;
    }>;
  }

  let result = await queryApple("https://buy.itunes.apple.com/verifyReceipt");

  // Status 21007: sandbox receipt sent to production environment, fallback to sandbox
  if (result.status === 21007) {
    result = await queryApple("https://sandbox.itunes.apple.com/verifyReceipt");
  }

  if (result.status !== 0 || !result.latest_receipt_info || result.latest_receipt_info.length === 0) {
    throw new Error(`Apple IAP verification failed with status: ${result.status}`);
  }

  const bundleId = result.receipt?.bundle_id;
  if (bundleId && bundleId !== "com.zigo.education") {
    throw new Error(`Unexpected Apple IAP bundle_id: ${bundleId}`);
  }

  const validItems = result.latest_receipt_info
    .filter((item) => item.expires_date_ms && !item.cancellation_date_ms)
    .sort((a, b) => Number(b.expires_date_ms) - Number(a.expires_date_ms));

  const latestInfo = validItems[0];
  if (!latestInfo?.expires_date_ms) {
    throw new Error("Apple IAP receipt does not contain an active subscription expiration date.");
  }

  const expiryMs = Number(latestInfo.expires_date_ms);
  if (!Number.isFinite(expiryMs) || expiryMs <= Date.now()) {
    throw new Error("Apple IAP subscription has expired.");
  }

  return {
    expiryTime: new Date(expiryMs).toISOString(),
    productId: latestInfo.product_id,
    transactionId: latestInfo.original_transaction_id || latestInfo.transaction_id,
  };
}
