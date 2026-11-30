import { describe, expect, it, vi } from "vitest";

import {
  fetchGooglePlayOfferPrice,
  isGooglePlayBillingAvailable,
  NativeZigoPlayBilling,
  purchaseGooglePlaySubscription,
  restoreGooglePlayPurchases,
} from "./google-play-billing";

describe("google-play-billing bridge", () => {
  it("uses the Capacitor ZigoPlayBilling bridge when running on Android", async () => {
    const plugin = {
      purchaseSubscription: vi.fn().mockResolvedValue({
        productId: "zigo_plus",
        planId: "student-monthly",
        purchaseToken: "token_123",
        orderId: "GPA.123",
        packageName: "com.zigo.education",
      }),
    };

    const originalWindow = globalThis.window;
    Object.defineProperty(globalThis, "window", {
      value: {
        Capacitor: { isNativePlatform: () => true, getPlatform: () => "android" },
        ZigoPlayBilling: plugin,
      },
      configurable: true,
    });

    try {
      expect(isGooglePlayBillingAvailable()).toBe(true);
      const result = await purchaseGooglePlaySubscription({ productId: "zigo_plus", planId: "student-monthly" });
      expect(plugin.purchaseSubscription).toHaveBeenCalledWith({
        productId: "zigo_plus",
        planId: "student-monthly",
        offerToken: undefined,
      });
      expect(result).toEqual({
        productId: "zigo_plus",
        planId: "student-monthly",
        purchaseToken: "token_123",
        orderId: "GPA.123",
        packageName: "com.zigo.education",
      });
    } finally {
      if (originalWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        Object.defineProperty(globalThis, "window", { value: originalWindow, configurable: true });
      }
    }
  });

  it("returns false on web even when Capacitor registers the web proxy in Plugins.ZigoPlayBilling", () => {
    const originalWindow = globalThis.window;
    Object.defineProperty(globalThis, "window", {
      value: {
        Capacitor: {
          isNativePlatform: () => false,
          getPlatform: () => "web",
          Plugins: {
            ZigoPlayBilling: NativeZigoPlayBilling,
          },
        },
      },
      configurable: true,
    });

    try {
      expect(isGooglePlayBillingAvailable()).toBe(false);
    } finally {
      if (originalWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        Object.defineProperty(globalThis, "window", { value: originalWindow, configurable: true });
      }
    }
  });

  it("defaults packageName to com.zigo.education if bridge omits it", async () => {
    const plugin = {
      purchaseSubscription: vi.fn().mockResolvedValue({
        productId: "zigo_plus",
        planId: "student-monthly",
        purchaseToken: "token_456",
        orderId: "GPA.456",
      }),
    };

    const originalWindow = globalThis.window;
    Object.defineProperty(globalThis, "window", {
      value: {
        Capacitor: {
          Plugins: {
            ZigoPlayBilling: plugin,
          },
        },
      },
      configurable: true,
    });

    try {
      expect(isGooglePlayBillingAvailable()).toBe(true);
      const result = await purchaseGooglePlaySubscription({ productId: "zigo_plus", planId: "student-monthly" });
      expect(result.packageName).toBe("com.zigo.education");
      expect(result.purchaseToken).toBe("token_456");
    } finally {
      if (originalWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        Object.defineProperty(globalThis, "window", { value: originalWindow, configurable: true });
      }
    }
  });

  it("falls back to NativePurchases plugin when ZigoPlayBilling is not present", async () => {
    const nativePlugin = {
      purchaseProduct: vi.fn().mockResolvedValue({
        productIdentifier: "zigo_plus_monthly",
        purchaseToken: "native_token_789",
        transactionId: "GPA.789",
      }),
    };

    const originalWindow = globalThis.window;
    Object.defineProperty(globalThis, "window", {
      value: {
        Capacitor: {
          Plugins: {
            NativePurchases: nativePlugin,
          },
        },
      },
      configurable: true,
    });

    try {
      expect(isGooglePlayBillingAvailable()).toBe(true);
      const result = await purchaseGooglePlaySubscription({ productId: "zigo_plus", planId: "student-monthly" });
      expect(nativePlugin.purchaseProduct).toHaveBeenCalledWith({
        productIdentifier: "zigo_plus",
        planIdentifier: "student-monthly",
      });
      expect(result).toEqual({
        productId: "zigo_plus_monthly",
        planId: "student-monthly",
        purchaseToken: "native_token_789",
        orderId: "GPA.789",
        packageName: "com.zigo.education",
      });
    } finally {
      if (originalWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        Object.defineProperty(globalThis, "window", { value: originalWindow, configurable: true });
      }
    }
  });

  it("returns false and throws when no bridge is available", async () => {
    const originalWindow = globalThis.window;
    Object.defineProperty(globalThis, "window", {
      value: {},
      configurable: true,
    });

    try {
      expect(isGooglePlayBillingAvailable()).toBe(false);
      await expect(
        purchaseGooglePlaySubscription({ productId: "zigo_plus", planId: "student-monthly" }),
      ).rejects.toThrow("Google Play Billing bridge is unavailable on this device.");

      const restored = await restoreGooglePlayPurchases();
      expect(restored).toEqual([]);

      const offerPrice = await fetchGooglePlayOfferPrice({
        productId: "zigo_plus",
        planId: "student-monthly",
      });
      expect(offerPrice).toBeNull();
    } finally {
      if (originalWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        Object.defineProperty(globalThis, "window", { value: originalWindow, configurable: true });
      }
    }
  });

  it("fetchGooglePlayOfferPrice prefers base offer when offerId is omitted and selects exact zigo_50_offer when requested", async () => {
    const plugin = {
      getProducts: vi.fn().mockResolvedValue({
        products: [
          {
            productId: "zigo_plus",
            offers: [
              {
                productId: "zigo_plus",
                basePlanId: "student-monthly",
                offerId: "zigo_50_offer",
                offerToken: "promo-tok",
                formattedPrice: "₺40,00",
                priceAmountMicros: 40000000,
                priceCurrencyCode: "TRY",
              },
              {
                productId: "zigo_plus",
                basePlanId: "student-monthly",
                offerId: "",
                offerToken: "base-tok",
                formattedPrice: "₺79,00",
                priceAmountMicros: 79000000,
                priceCurrencyCode: "TRY",
              },
            ],
          },
        ],
      }),
    };

    const originalWindow = globalThis.window;
    Object.defineProperty(globalThis, "window", {
      value: {
        Capacitor: {
          isNativePlatform: () => true,
          getPlatform: () => "android",
          Plugins: {
            ZigoPlayBilling: plugin,
          },
        },
      },
      configurable: true,
    });

    try {
      const baseOffer = await fetchGooglePlayOfferPrice({
        productId: "zigo_plus",
        planId: "student-monthly",
      });
      expect(baseOffer).toMatchObject({
        basePlanId: "student-monthly",
        offerToken: "base-tok",
        formattedPrice: "₺79,00",
        priceAmountMicros: 79000000,
      });

      const promoOffer = await fetchGooglePlayOfferPrice({
        productId: "zigo_plus",
        planId: "student-monthly",
        offerId: "zigo_50_offer",
      });
      expect(promoOffer).toMatchObject({
        basePlanId: "student-monthly",
        offerId: "zigo_50_offer",
        offerToken: "promo-tok",
        formattedPrice: "₺40,00",
        priceAmountMicros: 40000000,
      });
    } finally {
      if (originalWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        Object.defineProperty(globalThis, "window", { value: originalWindow, configurable: true });
      }
    }
  });
});
