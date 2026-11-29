import { describe, expect, it } from "vitest";

import {
  DEFAULT_CREATOR_PERKS,
  isEligibleCreator,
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
});
