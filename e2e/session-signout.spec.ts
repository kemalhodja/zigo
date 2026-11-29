import { expect, test } from "@playwright/test";

import { demoLogin, dismissAppIntro, isDemoAuthAvailable } from "./helpers";

test.describe("session persistence & sign-out controls", () => {
  test("signed-in user sees sign-out button on profile and signs out to /auth", async ({
    page,
    request,
  }, testInfo) => {
    await dismissAppIntro(page);
    if (!(await isDemoAuthAvailable(request, "student"))) {
      testInfo.skip(true, "Student demo auth unavailable on target");
      return;
    }

    await demoLogin(page, "student");

    await page.goto("/profile");
    const profileSignOut = page.getByTestId("profile-sign-out");
    await expect(profileSignOut).toBeVisible();

    const signOutResponse = page.waitForResponse(
      (res) => res.url().includes("/api/auth/sign-out") && res.request().method() === "POST",
      { timeout: 30_000 },
    );
    await profileSignOut.click();
    const res = await signOutResponse;
    expect(res.ok()).toBeTruthy();

    await page.waitForURL(/\/auth/, { timeout: 30_000 });

    // Confirm protected route bounces signed-out visitor back to /auth
    await page.goto("/profile/edit");
    await page.waitForURL(/\/auth/, { timeout: 30_000 });
  });

  test("mobile header hides Ders Talepleri shortcut for guest visitors", async ({ page }) => {
    await dismissAppIntro(page);
    await page.goto("/explore");
    await expect(page.getByRole("link", { name: "Ders Talepleri" })).toHaveCount(0);
  });
});
