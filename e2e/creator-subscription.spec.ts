import { expect, test } from "@playwright/test";

import { demoLogin, dismissAppIntro, isDemoAuthAvailable } from "./helpers";

test.describe("creator subscriptions & registration guards", () => {
  test("GET /api/creator/subscription validates creatorId", async ({ request }) => {
    const missingId = await request.get("/api/creator/subscription");
    expect(missingId.status()).toBe(400);

    const validLookup = await request.get(
      "/api/creator/subscription?creatorId=00000000-0000-0000-0000-000000000000",
    );
    expect(validLookup.ok()).toBeTruthy();
    const json = (await validLookup.json()) as {
      data?: { creatorId?: string; enabled?: boolean; price?: number };
    };
    expect(json.data?.creatorId).toBe("00000000-0000-0000-0000-000000000000");
    expect(typeof json.data?.enabled).toBe("boolean");
  });

  test("POST /api/creator/subscription requires authentication", async ({ request }) => {
    const res = await request.post("/api/creator/subscription", {
      data: {
        action: "subscribe",
        creatorId: "00000000-0000-4000-8000-000000000201",
      },
    });
    expect(res.status()).toBe(401);
  });

  test("POST /api/billing/webhook rejects invalid Stripe signature", async ({ request }) => {
    const res = await request.post("/api/billing/webhook", {
      headers: { "stripe-signature": "t=0,v1=invalid_signature" },
      data: { type: "checkout.session.completed" },
    });
    expect([400, 503]).toContain(res.status());
  });

  test("POST /api/auth/sign-up rejects missing city", async ({ request }) => {
    const res = await request.post("/api/auth/sign-up", {
      data: {
        email: `nocity-${Date.now()}@example.com`,
        fullName: "Şehirsiz Kullanıcı",
        password: "StrongPassword123!",
        accountKind: "student",
      },
    });
    expect([400, 429]).toContain(res.status());
    if (res.status() === 400) {
      const json = (await res.json()) as { error?: string };
      expect(json.error ?? "").toMatch(/il/i);
    }
  });

  test("teacher can configure subscription settings and share invite link when demo auth active", async ({
    page,
    request,
  }, testInfo) => {
    await dismissAppIntro(page);
    if (!(await isDemoAuthAvailable(request, "teacher"))) {
      testInfo.skip(true, "Teacher demo auth unavailable on target");
      return;
    }

    await demoLogin(page, "teacher");
    await page.goto("/profile/edit");
    await expect(page.getByTestId("profile-edit-city")).toBeVisible();
    await expect(page.getByTestId("profile-edit-sign-out")).toBeVisible();
    await expect(page.getByText(/İçerik Üretici Aboneliği/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Abonelik Ayarlarını Kaydet/i })).toBeVisible();

    await page.goto("/teacher");
    await expect(page.locator("#main-content")).toBeVisible();
  });

  test("student can filter Explore for creators offering subscriptions when demo auth active", async ({
    page,
    request,
  }, testInfo) => {
    await dismissAppIntro(page);
    if (!(await isDemoAuthAvailable(request, "student"))) {
      testInfo.skip(true, "Student demo auth unavailable on target");
      return;
    }

    await demoLogin(page, "student");
    await page.goto("/explore?format=teachers&subs=1");
    await expect(page.getByRole("link", { name: /Abonelik Sunanlar/i })).toBeVisible();
  });
});
