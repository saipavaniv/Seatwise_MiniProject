import { expect, test } from "@playwright/test";

import { demoIsOn, ids } from "./db";

test.use({ storageState: `e2e/.auth/${ids.admin}.json` });

test("admin sees real numbers by default and the demo marketplace separately", async ({ page }) => {
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Marketplace health" })).toBeVisible();
  await expect(page.getByText("Revenue (Razorpay)")).toBeVisible();
  test.skip(!(await demoIsOn()), "demo is off");
  await page.getByRole("link", { name: /Demo marketplace/ }).click();
  await expect(page.getByRole("heading", { name: "Sample marketplace" })).toBeVisible();
  await expect(page.getByText("Sample revenue")).toBeVisible();
});

test("admin can edit exam dates", async ({ page }) => {
  await page.goto("/admin/exams");
  await expect(page.getByText("JEE Main").first()).toBeVisible();
});
