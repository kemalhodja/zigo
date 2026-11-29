import { describe, expect, it, vi } from "vitest";

import {
  getBankTransferAccounts,
  getBankTransferConfig,
  getPendingBankTransferQueue,
  hasBankTransferConfigured,
  isBankTransferReadyForReview,
  reviewBankTransferSchema,
} from "@/lib/domain/bank-transfer";
import { findPlanById, resolveSubscriptionPeriodEnd } from "@/lib/domain/subscription-plans";

describe("bank-transfer", () => {
  it("parses review payloads with optional admin note", () => {
    const requestId = "c3333333-d444-4333-8333-333333333333";
    expect(
      reviewBankTransferSchema.parse({
        requestId,
        status: "approved",
        adminNote: " Dekont OK ",
      }),
    ).toEqual({
      requestId,
      status: "approved",
      adminNote: "Dekont OK",
    });

    expect(
      reviewBankTransferSchema.parse({
        requestId,
        status: "rejected",
      }).adminNote,
    ).toBeUndefined();
  });

  it("only marks pending bank transfers with an uploaded receipt as ready for admin review", () => {
    expect(isBankTransferReadyForReview({ status: "pending", receipt_storage_path: null })).toBe(false);
    expect(isBankTransferReadyForReview({ status: "pending", receipt_storage_path: "" })).toBe(false);
    expect(isBankTransferReadyForReview({ status: "pending", receipt_storage_path: "   " })).toBe(false);
    expect(isBankTransferReadyForReview({ status: "approved", receipt_storage_path: "u1/r1.png" })).toBe(false);
    expect(isBankTransferReadyForReview({ status: "rejected", receipt_storage_path: "u1/r1.png" })).toBe(false);
    expect(isBankTransferReadyForReview({ status: "cancelled", receipt_storage_path: "u1/r1.png" })).toBe(false);
    expect(isBankTransferReadyForReview({ status: "pending", receipt_storage_path: "u1/r1.png" })).toBe(true);
  });

  it("queries getPendingBankTransferQueue with non-null, non-empty receipt filter", async () => {
    const calls: Array<{ method: string; args: unknown[] }> = [];
    const order = vi.fn().mockResolvedValue({ data: [], error: null });
    const neq = vi.fn().mockImplementation((...args: unknown[]) => {
      calls.push({ method: "neq", args });
      return { order };
    });
    const not = vi.fn().mockImplementation((...args: unknown[]) => {
      calls.push({ method: "not", args });
      return { neq };
    });
    const eq = vi.fn().mockImplementation((...args: unknown[]) => {
      calls.push({ method: "eq", args });
      return { not };
    });
    const select = vi.fn().mockImplementation((...args: unknown[]) => {
      calls.push({ method: "select", args });
      return { eq };
    });
    const from = vi.fn().mockReturnValue({ select });
    const supabase = { from } as unknown as Parameters<typeof getPendingBankTransferQueue>[0];

    await getPendingBankTransferQueue(supabase);

    expect(from).toHaveBeenCalledWith("bank_transfer_requests");
    expect(calls).toContainEqual({ method: "eq", args: ["status", "pending"] });
    expect(calls).toContainEqual({ method: "not", args: ["receipt_storage_path", "is", null] });
    expect(calls).toContainEqual({ method: "neq", args: ["receipt_storage_path", ""] });
  });

  it("detects bank transfer env configuration", () => {
    const keys = [
      "ZIGO_BANK_IBAN",
      "ZIGO_BANK_ACCOUNT_NAME",
      "ZIGO_BANK_NAME",
      "ZIGO_BANK_BRANCH",
      "ZIGO_BANK_ACCOUNT_NO",
      "ZIGO_BANK_LABEL",
      "ZIGO_BANK_2_IBAN",
      "ZIGO_BANK_2_ACCOUNT_NAME",
      "ZIGO_BANK_2_NAME",
    ] as const;
    const original = Object.fromEntries(keys.map((key) => [key, process.env[key]]));

    for (const key of keys) {
      delete process.env[key];
    }
    expect(hasBankTransferConfigured()).toBe(false);
    expect(getBankTransferConfig()).toBeNull();
    expect(getBankTransferAccounts()).toEqual([]);

    process.env.ZIGO_BANK_IBAN = "TR00 0000 0000 0000 0000 0000 00";
    process.env.ZIGO_BANK_ACCOUNT_NAME = "Zigo Eduspire";
    process.env.ZIGO_BANK_NAME = "Demo Bank";
    process.env.ZIGO_BANK_BRANCH = "721 / Demo Şube";
    process.env.ZIGO_BANK_ACCOUNT_NO = "10262175";
    process.env.ZIGO_BANK_LABEL = "Halkbank";
    process.env.ZIGO_BANK_2_IBAN = "TR93 0015 7000 0000 0128 3325 48";
    process.env.ZIGO_BANK_2_ACCOUNT_NAME = "Nezih Eğitim";
    process.env.ZIGO_BANK_2_NAME = "Enpara Bank A.Ş.";
    process.env.ZIGO_BANK_2_LABEL = "Enpara";

    expect(hasBankTransferConfigured()).toBe(true);
    expect(getBankTransferAccounts()).toHaveLength(2);
    expect(getBankTransferConfig()).toEqual(getBankTransferAccounts()[0]);
    expect(getBankTransferAccounts()[1]?.iban).toBe("TR930015700000000128332548");

    for (const key of keys) {
      if (original[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = original[key];
      }
    }
  });
});

describe("resolveSubscriptionPeriodEnd", () => {
  it("extends monthly plans by one month", () => {
    const end = resolveSubscriptionPeriodEnd("student-monthly", new Date("2026-06-01T10:00:00.000Z"));
    expect(end.startsWith("2026-07-01")).toBe(true);
  });

  it("extends semiannual plans by six months", () => {
    const end = resolveSubscriptionPeriodEnd("student-semiannual", new Date("2026-01-15T10:00:00.000Z"));
    expect(end.startsWith("2026-07-15")).toBe(true);
  });

  it("extends yearly plans by one year", () => {
    const end = resolveSubscriptionPeriodEnd("student-yearly", new Date("2026-03-10T10:00:00.000Z"));
    expect(end.startsWith("2027-03-10")).toBe(true);
  });

  it("resolves known plan ids", () => {
    expect(findPlanById("family-monthly")?.interval).toBe("monthly");
  });
});
