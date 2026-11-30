import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { GooglePlaySubscriptionModal } from "./google-play-subscription-modal";

describe("GooglePlaySubscriptionModal", () => {
  it("renders the Google Play subscription panel with payment choices", () => {
    const html = renderToStaticMarkup(
      <GooglePlaySubscriptionModal
        basePriceTry={98}
        isOpen
        onClose={() => undefined}
        onConfirm={() => undefined}
        selectedInterval="monthly"
      />,
    );

    expect(html).toContain("Abonelik Özeti");
    expect(html).toContain("Zigo Plus (Aylık)");
    expect(html).toContain("98");
    expect(html).not.toContain("Promosyon Kodu");
    expect(html).toContain("Başlangıç Tarihi:");
    expect(html).toContain("Bitiş Tarihi:");
  });

  it("applies the trial window discount badge", () => {
    const html = renderToStaticMarkup(
      <GooglePlaySubscriptionModal
        basePriceTry={98}
        isWithinTrialWindow
        isOpen
        onClose={() => undefined}
        onConfirm={() => undefined}
        selectedInterval="monthly"
      />,
    );

    expect(html).toContain("%50 indirim");
    expect(html).toContain("196");
  });

  it("uses explicit compareAtPriceTry and teacher trialDays without doubling rounded promo price", () => {
    const html = renderToStaticMarkup(
      <GooglePlaySubscriptionModal
        basePriceTry={40}
        compareAtPriceTry={79}
        isOpen
        isWithinTrialWindow
        onClose={() => undefined}
        onConfirm={() => undefined}
        planId="student-monthly"
        selectedInterval="monthly"
        trialDays={30}
      />,
    );

    expect(html).toContain("İlk 30 güne özel %50 indirim uygulandı!");
    expect(html).toContain("40");
    expect(html).toContain("79");
    expect(html).not.toContain("158");
    expect(html).not.toContain("80 ₺");
  });
});
