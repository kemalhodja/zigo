import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  resolveWhatsAppGateDecision,
  WhatsAppConsentModal,
} from "./whatsapp-consent-modal";

describe("WhatsAppConsentModal", () => {
  it("enforces Zigo Plus subscription and explicit user consent decisions", () => {
    expect(resolveWhatsAppGateDecision(false, false)).toBe("paywall");
    expect(resolveWhatsAppGateDecision(false, true)).toBe("paywall");
    expect(resolveWhatsAppGateDecision(true, false)).toBe("need_consent");
    expect(resolveWhatsAppGateDecision(true, true)).toBe("redirect");
  });

  it("renders consent checkbox and disabled confirm button until user consents", () => {
    const html = renderToStaticMarkup(
      <WhatsAppConsentModal
        isOpen
        onClose={() => undefined}
        onConfirm={() => undefined}
        targetUrl="https://wa.me/905365647631?text=Merhaba"
        contextTitle="WhatsApp Destek Yönlendirmesi"
      />,
    );

    expect(html).toContain("WhatsApp Destek Yönlendirmesi");
    expect(html).toContain("Zigo Plus aboneliğiniz doğrulandı");
    expect(html).toContain("type=\"checkbox\"");
    expect(html).toContain("İzin Ver ve WhatsApp&#x27;a Git");
    expect(html).toContain("disabled");
  });

  it("renders nothing when closed or missing targetUrl", () => {
    expect(
      renderToStaticMarkup(
        <WhatsAppConsentModal
          isOpen={false}
          onClose={() => undefined}
          onConfirm={() => undefined}
          targetUrl="https://wa.me/905365647631"
        />,
      ),
    ).toBe("");
    expect(
      renderToStaticMarkup(
        <WhatsAppConsentModal
          isOpen
          onClose={() => undefined}
          onConfirm={() => undefined}
          targetUrl={null}
        />,
      ),
    ).toBe("");
  });
});
