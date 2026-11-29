import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminBankTransferActions } from "@/components/admin-bank-transfer-actions";
import { AdminStudentDocumentActions } from "@/components/admin-student-document-actions";
import { LocaleProvider } from "@/lib/i18n/locale-context";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: vi.fn(),
    push: vi.fn(),
  }),
}));

describe("Admin review submitter profile links", () => {
  it("renders clickable profile and 360 links on bank-transfer receipt cards", () => {
    const html = renderToStaticMarkup(
      <LocaleProvider initialLocale="tr">
        <AdminBankTransferActions
          request={{
            id: "req-1",
            user_id: "user-transfer-1",
            plan_id: "zigo-plus-student-monthly",
            amount_try: 40,
            reference_code: "ZIGO-TEST123",
            status: "pending",
            receipt_storage_path: "receipts/test.png",
            created_at: "2026-11-30T00:00:00Z",
            user: {
              id: "user-transfer-1",
              full_name: "Elif Yılmaz",
              email: "elif@example.com",
              role: "student",
              city: "Ankara",
              school_name: "Atatürk Anadolu Lisesi",
              grade_level: "11. Sınıf",
              is_verified: true,
              is_premium: false,
            },
          }}
        />
      </LocaleProvider>,
    );

    expect(html).toContain("Elif Yılmaz");
    expect(html).toContain("elif@example.com");
    expect(html).toContain("Ankara");
    expect(html).toContain("Atatürk Anadolu Lisesi");
    expect(html).toContain('href="/profile/user-transfer-1"');
    expect(html).toContain('href="/admin/users/user-transfer-1"');
    expect(html).toContain("Profili Gör");
  });

  it("renders clickable profile and 360 links on student document verification cards", () => {
    const html = renderToStaticMarkup(
      <LocaleProvider initialLocale="tr">
        <AdminStudentDocumentActions
          city="İzmir"
          documentUrl="https://cdn.example/meb-doc.pdf"
          email="kaan@example.com"
          fullName="Kaan Demir"
          gradeLevel="8. Sınıf"
          isVerified={false}
          role="student"
          schoolName="Bornova Ortaokulu"
          studentId="student-doc-1"
        />
      </LocaleProvider>,
    );

    expect(html).toContain("Kaan Demir");
    expect(html).toContain("kaan@example.com");
    expect(html).toContain("İzmir");
    expect(html).toContain("Bornova Ortaokulu");
    expect(html).toContain("8. Sınıf");
    expect(html).toContain('href="/profile/student-doc-1"');
    expect(html).toContain('href="/admin/users/student-doc-1"');
    expect(html).toContain('href="https://cdn.example/meb-doc.pdf"');
  });
});
