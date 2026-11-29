import { afterEach, describe, expect, it, vi } from "vitest";

import {
  DEFAULT_CREATOR_PERKS,
  isEligibleCreator,
  subscribeToCreator,
  updateCreatorSubscriptionSettingsSchema,
} from "@/lib/domain/creator-subscription";

describe("Creator Subscription Domain", () => {
  describe("isEligibleCreator", () => {
    it("recognizes teacher role as eligible creator", () => {
      expect(isEligibleCreator("teacher")).toBe(true);
    });

    it("recognizes publisher, platform and institution roles as eligible creators", () => {
      expect(isEligibleCreator("publisher")).toBe(true);
      expect(isEligibleCreator("education_platform")).toBe(true);
      expect(isEligibleCreator("education_institution")).toBe(true);
    });

    it("recognizes institution and yayinevi organization types as eligible creators", () => {
      expect(isEligibleCreator("teacher", "yayinevi")).toBe(true);
      expect(isEligibleCreator("user", "egitim_platformu")).toBe(true);
      expect(isEligibleCreator("user", "egitim_kurumu")).toBe(true);
      expect(isEligibleCreator("user", "kurs")).toBe(true);
      expect(isEligibleCreator("user", "okul")).toBe(true);
    });

    it("rejects non-creator roles like student and parent without organization type", () => {
      expect(isEligibleCreator("student")).toBe(false);
      expect(isEligibleCreator("parent")).toBe(false);
      expect(isEligibleCreator(null)).toBe(false);
      expect(isEligibleCreator(undefined)).toBe(false);
    });
  });

  describe("updateCreatorSubscriptionSettingsSchema", () => {
    it("validates correct price and perks", () => {
      const valid = updateCreatorSubscriptionSettingsSchema.parse({
        enabled: true,
        price: 99.9,
        perks: DEFAULT_CREATOR_PERKS.join("\n"),
      });

      expect(valid.enabled).toBe(true);
      expect(valid.price).toBe(99.9);
      expect(valid.perks).toBeDefined();
    });

    it("rejects negative price", () => {
      expect(() =>
        updateCreatorSubscriptionSettingsSchema.parse({
          enabled: true,
          price: -10,
        }),
      ).toThrow();
    });

    it("rejects excessively high price (> 10000 TL)", () => {
      expect(() =>
        updateCreatorSubscriptionSettingsSchema.parse({
          enabled: true,
          price: 15000,
        }),
      ).toThrow();
    });
  });

  describe("subscribeToCreator security & billing guards", () => {
    afterEach(() => {
      vi.unstubAllEnvs();
    });

    it("blocks self-subscription", async () => {
      const fakeSupabase = {
        auth: {
          getUser: async () => ({ data: { user: { id: "creator-1" } } }),
        },
      } as never;

      const res = await subscribeToCreator(fakeSupabase, "creator-1");
      expect(res.success).toBe(false);
      expect(res.error).toContain("Kendi kendinize");
    });

    it("refuses silent free activation in production for paid creator when Stripe is missing", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
      vi.stubEnv("STRIPE_SECRET_KEY", "");
      vi.stubEnv("ZIGO_BILLING_DEV_BYPASS", "false");

      const fakeSupabase = {
        auth: {
          getUser: async () => ({ data: { user: { id: "student-1", email: "s@zigo.app" } } }),
        },
        from: () => ({
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: {
                  id: "creator-1",
                  full_name: "Ayşe Öğretmen",
                  role: "teacher",
                  organization_type: null,
                  creator_subscription_enabled: true,
                  creator_subscription_price: 99,
                  creator_subscription_perks: null,
                  creator_subscription_currency: "TRY",
                },
                error: null,
              }),
            }),
          }),
        }),
      } as never;

      const res = await subscribeToCreator(fakeSupabase, "creator-1");
      expect(res.success).toBe(false);
      expect(res.error).toContain("Ödeme altyapısı");
    });
  });
});
