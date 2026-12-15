import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { describe, it } from "node:test";

import {
  buildPaytrMerchantOid,
  parsePaytrMerchantOid,
  verifyPaytrCallbackHash,
} from "./paytr";

describe("PayTR billing domain", () => {
  it("encodes and decodes userId and interval in merchant_oid", () => {
    const userId = "123e4567-e89b-12d3-a456-426614174000";
    const monthlyOid = buildPaytrMerchantOid(userId, "monthly");
    const yearlyOid = buildPaytrMerchantOid(userId, "yearly");

    assert.match(monthlyOid, /^ZGP[0-9a-f]{32}M[0-9A-Z]+$/);
    assert.match(yearlyOid, /^ZGP[0-9a-f]{32}Y[0-9A-Z]+$/);

    const parsedM = parsePaytrMerchantOid(monthlyOid);
    assert.deepEqual(parsedM, { userId, interval: "monthly", intervalDays: 30 });

    const parsedY = parsePaytrMerchantOid(yearlyOid);
    assert.deepEqual(parsedY, { userId, interval: "yearly", intervalDays: 365 });

    assert.equal(parsePaytrMerchantOid("invalid-oid"), null);
  });

  it("verifies PayTR callback HMAC hash safely and rejects tampering", () => {
    const merchantKey = "test_key_123";
    const merchantSalt = "test_salt_456";
    const merchantOid = buildPaytrMerchantOid("123e4567-e89b-12d3-a456-426614174000", "monthly");
    const status = "success";
    const totalAmount = "9950";

    const validHash = createHmac("sha256", merchantKey)
      .update(merchantOid + merchantSalt + status + totalAmount)
      .digest("base64");

    assert.equal(
      verifyPaytrCallbackHash({
        merchantOid,
        status,
        totalAmount,
        hash: validHash,
        merchantKey,
        merchantSalt,
      }),
      true,
    );

    assert.equal(
      verifyPaytrCallbackHash({
        merchantOid,
        status,
        totalAmount: "100",
        hash: validHash,
        merchantKey,
        merchantSalt,
      }),
      false,
    );
  });
});
