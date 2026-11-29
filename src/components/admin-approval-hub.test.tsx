import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminApprovalHub } from "@/components/admin-approval-hub";
import { LocaleProvider } from "@/lib/i18n/locale-context";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: vi.fn(),
    push: vi.fn(),
  }),
}));

describe("AdminApprovalHub bank transfer queue", () => {
  it("ignores draft bank transfer requests without an uploaded receipt", () => {
    const html = renderToStaticMarkup(
      <LocaleProvider initialLocale="tr">
        <AdminApprovalHub
          bankTransfers={[
            {
              id: "req-draft",
              user_id: "user-draft",
              plan_id: "zigo-plus-student-monthly",
              amount_try: 40,
              reference_code: "ZIGO-DRAFT123",
              status: "pending",
              receipt_storage_path: null,
              created_at: "2026-11-30T00:00:00Z",
              user: {
                id: "user-draft",
                full_name: "Dekont Yüklememiş Kullanıcı",
                email: "draft@zigo.test",
                role: "student",
              },
            },
          ]}
          pendingUsers={[]}
          studentDocuments={[]}
        />
      </LocaleProvider>,
    );

    expect(html).toContain("Toplam Bekleyen: 0");
    expect(html).not.toContain("Dekont Yüklememiş Kullanıcı");
  });

  it("only counts and tracks pending transfers that have a submitted receipt", () => {
    const html = renderToStaticMarkup(
      <LocaleProvider initialLocale="tr">
        <AdminApprovalHub
          bankTransfers={[
            {
              id: "req-draft",
              user_id: "user-draft",
              plan_id: "zigo-plus-student-monthly",
              amount_try: 40,
              reference_code: "ZIGO-DRAFT123",
              status: "pending",
              receipt_storage_path: null,
              created_at: "2026-11-30T00:00:00Z",
              user: {
                id: "user-draft",
                full_name: "Dekontsuz Taslak",
                email: "draft@zigo.test",
                role: "student",
              },
            },
            {
              id: "req-paid",
              user_id: "user-paid",
              plan_id: "zigo-plus-student-monthly",
              amount_try: 40,
              reference_code: "ZIGO-PAID123",
              status: "pending",
              receipt_storage_path: "user-paid/req-paid.png",
              created_at: "2026-11-30T00:01:00Z",
              user: {
                id: "user-paid",
                full_name: "Dekont Gönderen Öğrenci",
                email: "paid@zigo.test",
                role: "student",
              },
            },
          ]}
          pendingUsers={[]}
          studentDocuments={[]}
        />
      </LocaleProvider>,
    );

    expect(html).toContain("Toplam Bekleyen: 1");
    expect(html).toMatch(/Havale Dekontları<\/span><span[^>]*>1<\/span>/);
  });
});
