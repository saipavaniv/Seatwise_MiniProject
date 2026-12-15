import { expect, test } from "@playwright/test";

import { ids, q } from "./db";

test.use({ storageState: `e2e/.auth/${ids.fresh}.json` });

test("a Commerce student with 54% onboards, mixes courses, and gets a Plan B", async ({ page }) => {
  await page.goto("/onboarding");
  // Cookie choice: essential only, so nothing about browsing is stored
  await page.getByRole("dialog", { name: "Cookie choices" }).getByRole("button", { name: "Essential only" }).click();
  await page.getByRole("button", { name: /I am a student/ }).click();
  // Step 1: marks and stream
  await page.getByRole("radio", { name: "Already passed" }).click();
  await page.getByLabel("Percentage").fill("54");
  await page.locator("select").nth(0).selectOption("Maharashtra");
  await page.getByRole("button", { name: /^Commerce/ }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  // Step 2: exams (CUET is the Commerce route; JEE is not offered)
  await expect(page.locator("button:has-text('JEE Main')")).toHaveCount(0);
  await page.locator("button:has-text('CUET')").first().click();
  await page.getByRole("button", { name: "Continue" }).click();
  // Step 3: courses from two different fields
  await page.locator("button:has-text('Business Administration')").first().click();
  await page.locator("button:has-text('Journalism')").first().click();
  await expect(page.getByRole("button", { name: "Business AdministrationMain choice" }).first()).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  // Step 4: visibility and About me. Contact details are refused.
  await page.locator("select").first().selectOption("2007");
  await page.getByPlaceholder("10 digits").fill("9876543210");
  await page.getByLabel(/About me/).fill("I love writing. Call me on 98765 43210.");
  await page.getByRole("button", { name: "Yes, let colleges find me" }).click();
  await expect(page.getByText(/remove contact details/i)).toBeVisible();
  await page.getByLabel(/About me/).fill("I write for my school magazine and want to study business or journalism.");
  await page.getByRole("button", { name: "Yes, let colleges find me" }).click();
  await page.waitForURL(/\/me/);

  // Home: the journey, the marks warning with a Plan B, and one tab per course
  await expect(page.getByText("Colleges shortlist you")).toBeVisible();
  await expect(page.getByText("Your marks still open plenty of doors")).toBeVisible();
  const tabs = page.getByRole("tab");
  await expect(tabs).toHaveCount(2);
  await tabs.nth(1).click();
  await expect(page).toHaveURL(/course=bjmc/);

  // The phone number is stored encrypted: the database never holds the digits.
  const [row] = await q<{ phone: string }>(`select phone from "StudentProfile" where "userId" = $1`, [ids.fresh]);
  expect(row!.phone).toMatch(/^enc:v1:/);
  expect(row!.phone).not.toContain("43210");
  // ...and the student still sees their own number.
  await page.goto("/me/profile");
  await expect(page.locator('input[value="9876543210"]')).toBeVisible();
});
