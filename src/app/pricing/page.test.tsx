import type * as ReactModule from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import PricingPage from "@/app/pricing/page";

vi.mock("react", async () => {
  const actual = await vi.importActual<typeof ReactModule>("react");
  return {
    ...actual,
    useState: (initial: unknown) => {
      if (
        typeof initial === "object" &&
        initial !== null &&
        "isLoading" in initial &&
        "trialDaysRemaining" in initial
      ) {
        return actual.useState({ ...initial, isLoading: false });
      }
      return actual.useState(initial);
    },
  };
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: vi.fn(),
}));

describe("PricingPage", () => {
  it("hides suspended B2B institutional bulk licensing tiers and renders crisp role gradients", () => {
    const html = renderToStaticMarkup(<PricingPage />);

    expect(html).not.toContain("Okul, Kurs &amp; Kurumsal B2B Lisanslar");
    expect(html).not.toContain("Kurumunuzun Öğrenci Sayısına Göre Ölçeklenen Paketler");
    expect(html).not.toContain("Başlangıç Kurum");
    expect(html).not.toContain("Kampüs &amp; Dershane");
    expect(html).not.toContain("Zincir Okul &amp; Yayınevi");
    expect(html).not.toContain("Kurumsal toplu lisanslar için");

    expect(html).toContain("from-violet-600 to-fuchsia-600");
    expect(html).toContain("from-cyan-500 to-teal-600");
    expect(html).toContain("from-amber-500 to-orange-600");
    expect(html).not.toContain("from-aqua to-mint");
    expect(html).not.toContain("from-sun to-peach");
  });
});
