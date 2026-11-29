import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { ZigoPlusPlansSection } from "@/components/zigo-plus-plans-section";
import { LocaleProvider } from "@/lib/i18n/locale-context";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: vi.fn(),
    push: vi.fn(),
  }),
}));

describe("ZigoPlusPlansSection contrast and surface safety", () => {
  it("uses dark card surface instead of white linear-card behind white text", () => {
    const html = renderToStaticMarkup(
      <LocaleProvider initialLocale="tr">
        <ZigoPlusPlansSection
          groups={[
            {
              id: "student",
              title: "Öğrenci Paketi",
              subtitle: "Tüm premium öğrenme araçları",
              benefits: ["Sınırsız soru çözümü", "Zeka oyunları"],
              cancelPath: "/pricing",
              plans: [
                {
                  id: "zigo-plus-student-monthly",
                  interval: "monthly",
                  intervalLabel: "Aylık Zigo Plus",
                  priceTry: 40,
                  compareAtTry: 79,
                },
                {
                  id: "zigo-plus-student-yearly",
                  interval: "yearly",
                  intervalLabel: "Yıllık Zigo Plus",
                  priceTry: 499,
                  compareAtTry: 499,
                },
              ],
            },
          ]}
        />
      </LocaleProvider>,
    );

    expect(html).toContain("bg-slate-950");
    expect(html).toContain("bg-slate-900/95");
    expect(html).not.toContain("linear-card");
    expect(html).toContain("Aylık Plan");
    expect(html).toContain("Yıllık Plan");
  });
});

