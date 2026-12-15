import { createHmac, timingSafeEqual } from "crypto";

export type PaytrConfig = {
  merchantId: string;
  merchantKey: string;
  merchantSalt: string;
};

export function getPaytrConfig(): PaytrConfig | null {
  const merchantId = process.env.PAYTR_MERCHANT_ID?.trim();
  const merchantKey = process.env.PAYTR_MERCHANT_KEY?.trim();
  const merchantSalt = process.env.PAYTR_MERCHANT_SALT?.trim();
  if (!merchantId || !merchantKey || !merchantSalt) return null;
  return { merchantId, merchantKey, merchantSalt };
}

export function hasPaytrConfigured(): boolean {
  return Boolean(getPaytrConfig());
}

/**
 * Encodes userId (32 hex chars) and billing interval (M/Y) into an alphanumeric
 * PayTR-compliant merchant_oid so callbacks can activate subscriptions deterministically.
 */
export function buildPaytrMerchantOid(userId: string, interval: "monthly" | "yearly"): string {
  const hexUuid = userId.replaceAll("-", "").toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(hexUuid)) {
    throw new Error("Invalid userId format for PayTR merchant_oid.");
  }
  const code = interval === "yearly" ? "Y" : "M";
  const ts = Date.now().toString(36).toUpperCase();
  return `ZGP${hexUuid}${code}${ts}`;
}

export function parsePaytrMerchantOid(
  merchantOid: string,
): { userId: string; interval: "monthly" | "yearly"; intervalDays: number } | null {
  const match = /^ZGP([0-9a-f]{32})([MY])[0-9A-Z]+$/i.exec(merchantOid.trim());
  if (!match) return null;
  const raw = match[1].toLowerCase();
  const userId = `${raw.slice(0, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}-${raw.slice(16, 20)}-${raw.slice(20, 32)}`;
  const interval = match[2].toUpperCase() === "Y" ? "yearly" : "monthly";
  return {
    userId,
    interval,
    intervalDays: interval === "yearly" ? 365 : 30,
  };
}

export function createPaytrCheckoutToken(params: {
  merchantId: string;
  merchantKey: string;
  merchantSalt: string;
  userIp: string;
  merchantOid: string;
  email: string;
  paymentAmountKurus: number;
  userBasketBase64: string;
  noInstallment: "0" | "1";
  maxInstallment: string;
  currency: "TL";
  testMode: "0" | "1";
}): string {
  const hashStr =
    params.merchantId +
    params.userIp +
    params.merchantOid +
    params.email +
    String(params.paymentAmountKurus) +
    params.userBasketBase64 +
    params.noInstallment +
    params.maxInstallment +
    params.currency +
    params.testMode;

  return createHmac("sha256", params.merchantKey)
    .update(hashStr + params.merchantSalt)
    .digest("base64");
}

export function verifyPaytrCallbackHash(params: {
  merchantOid: string;
  status: string;
  totalAmount: string;
  hash: string;
  merchantKey: string;
  merchantSalt: string;
}): boolean {
  if (!params.merchantOid || !params.status || !params.totalAmount || !params.hash) {
    return false;
  }
  const expected = createHmac("sha256", params.merchantKey)
    .update(params.merchantOid + params.merchantSalt + params.status + params.totalAmount)
    .digest("base64");

  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(params.hash.trim(), "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
