import { expect, test } from "@playwright/test";

import { dismissAppIntro } from "./helpers";

test.describe("registration account kinds and mandatory city", () => {
  test.beforeEach(async ({ page }) => {
    await dismissAppIntro(page);
  });

  test("sign-up shows all six creator and learner account groups", async ({ page }) => {
    await page.goto("/auth");
    await page.getByTestId("auth-mode-sign-up").click();

    await expect(page.getByTestId("registration-primary-student")).toBeVisible();
    await expect(page.getByTestId("registration-primary-parent")).toBeVisible();
    await expect(page.getByTestId("registration-primary-teacher")).toBeVisible();
    await expect(page.getByTestId("registration-primary-institution")).toBeVisible();
    await expect(page.getByTestId("registration-primary-platform")).toBeVisible();
    await expect(page.getByTestId("registration-primary-publisher")).toBeVisible();
  });

  test("sign-up requires selecting a city from 81 provinces", async ({ page }) => {
    await page.goto("/auth");

    // Not visible in sign-in mode
    await expect(page.getByTestId("auth-signup-city")).toHaveCount(0);

    // Switch to sign-up
    await page.getByTestId("auth-mode-sign-up").click();
    const citySelect = page.getByTestId("auth-signup-city");
    await expect(citySelect).toBeVisible();
    await expect(citySelect).toHaveAttribute("required", "");

    // Verify 81 Turkish provinces + placeholder option (82 total)
    const optionCount = await citySelect.locator("option").count();
    expect(optionCount).toBe(82);

    // Fill name, email, password, terms, KVKK, and role — WITHOUT selecting a city
    await page.getByPlaceholder("Zigo Kullanıcı").fill("Test Öğrenci");
    await page.getByPlaceholder("sen@ornek.com").fill("citytest@example.com");
    await page.getByPlaceholder(/en az|password/i).fill("StrongPass123!");
    await page.locator('input[type="checkbox"]').nth(0).check();
    await page.locator('input[type="checkbox"]').nth(1).check();
    await page.getByTestId("registration-primary-student").click();

    const submitButton = page.locator('form button[type="submit"]');
    await expect(submitButton).toBeDisabled();

    // Selecting İstanbul enables submit
    await citySelect.selectOption("İstanbul");
    await expect(submitButton).toBeEnabled();
  });

  test("student selection highlights student account copy", async ({ page }) => {
    await page.goto("/auth");
    await page.getByTestId("auth-mode-sign-up").click();
    await page.getByTestId("registration-primary-student").click();
    await expect(page.getByText(/YKS, LGS ve sınav hazırlığı/i)).toBeVisible();
  });

  test("teacher selection highlights teacher account copy", async ({ page }) => {
    await page.goto("/auth");
    await page.getByTestId("auth-mode-sign-up").click();
    await page.getByTestId("registration-primary-teacher").click();
    await expect(page.getByText(/Bireysel içerik üreticisi/i)).toBeVisible();
  });
});
