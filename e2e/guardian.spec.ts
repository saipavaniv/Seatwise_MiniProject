import { expect, test } from "@playwright/test";

import { DOMAIN, ids, q } from "./db";

/** Under-18 students: the approval link goes only to the parent, and the student cannot approve themselves. */
test.use({ storageState: `e2e/.auth/${ids.minor}.json` });

test("the student never sees the parent's approval link", async ({ page }) => {
  await page.goto("/me");
  await expect(page.getByText(/parent or guardian/i).first()).toBeVisible();
  expect(await page.content()).not.toContain("/guardian/");
});

test("opening the parent's link as the student does not approve", async ({ page }) => {
  await page.goto("/guardian/e2e-guardian-token");
  await expect(page.getByText("This link is for your parent or guardian")).toBeVisible();
  await expect(page.getByRole("button", { name: /approve/i })).toHaveCount(0);
  const [sp] = await q<{ guardianApprovedAt: Date | null }>(`select "guardianApprovedAt" from "StudentProfile" where "userId" = $1`, [ids.minor]);
  expect(sp?.guardianApprovedAt).toBeNull();
});

test("the student cannot give their own email as the parent's", async ({ page }) => {
  await page.goto("/me/privacy#guardian");
  await page.getByLabel("Their email").fill(`${ids.minor}@${DOMAIN}`);
  await page.getByRole("button", { name: /Send to this email|Send approval email/ }).click();
  await expect(page.getByText("Use your parent or guardian's own email, not yours.")).toBeVisible();
});
