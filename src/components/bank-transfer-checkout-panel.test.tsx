import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { BankTransferCheckoutPanel } from "@/components/bank-transfer-checkout-panel";
import { LocaleProvider } from "@/lib/i18n/locale-context";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: vi.fn(),
    push: vi.fn(),
  }),
}));

const sampleBanks = [
  {
    id: "bank-slot-1",
    label: "Ana Hesap",
    iban: "TR000000000000000000000000",
    accountName: "Zigo Test",
    bankName: "Ziraat Bankası",
    branchName: null,
    accountNumber: null,
  },
];

describe("BankTransferCheckoutPanel status guidance", () => {
  it("tells the user receipt upload is required before approval when no receipt has been uploaded yet", () => {
    const html = renderToStaticMarkup(
      <LocaleProvider initialLocale="tr">
        <BankTransferCheckoutPanel
          amountTry={40}
          banks={sampleBanks}
          campaignActive
          compareAtTry={79}
          configured
          initialRequest={{
            id: "req-1",
            user_id: "user-1",
            plan_id: "zigo-plus-student-monthly",
            amount_try: 40,
            reference_code: "ZIGO-TEST123",
            status: "pending",
            receipt_storage_path: null,
            admin_note: null,
            reviewed_by: null,
            reviewed_at: null,
            period_end: null,
            created_at: "2026-11-30T00:00:00Z",
          }}
          planId="zigo-plus-student-monthly"
          planLabel="Öğrenci · Aylık"
        />
      </LocaleProvider>,
    );

    expect(html).toContain("ödeme yaptıktan sonra onay için dekont yükleyin");
    expect(html).toContain("Ödeme dekontunu yükle (Onay için gerekli)");
  });

  it("shows waiting for admin approval once the receipt has been uploaded", () => {
    const html = renderToStaticMarkup(
      <LocaleProvider initialLocale="tr">
        <BankTransferCheckoutPanel
          amountTry={40}
          banks={sampleBanks}
          campaignActive
          compareAtTry={79}
          configured
          initialRequest={{
            id: "req-2",
            user_id: "user-1",
            plan_id: "zigo-plus-student-monthly",
            amount_try: 40,
            reference_code: "ZIGO-TEST456",
            status: "pending",
            receipt_storage_path: "user-1/req-2.png",
            admin_note: null,
            reviewed_by: null,
            reviewed_at: null,
            period_end: null,
            created_at: "2026-11-30T00:00:00Z",
          }}
          planId="zigo-plus-student-monthly"
          planLabel="Öğrenci · Aylık"
        />
      </LocaleProvider>,
    );

    expect(html).toContain("Dekont gönderildi");
    expect(html).toContain("Dekont yüklendi ve onay merkezine iletildi.");
  });
});
