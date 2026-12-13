import { expect, test, type Browser } from "@playwright/test";

import { balance, demoIsOn, ids, q, studentCode } from "./db";

/**
 * The whole consent marketplace, end to end, on the demo college:
 * college shortlists → student says yes and picks fields → college spends one credit → contact details open.
 */
test.describe.configure({ mode: "serial" });
test.beforeAll(async () => test.skip(!(await demoIsOn()), "Turn the demo on first: npm run demo:on"));

const as = (browser: Browser, id: string) => browser.newContext({ storageState: `e2e/.auth/${id}.json` }).then((c) => c.newPage());

test("college shortlists a student it can only see anonymously", async ({ browser }) => {
  const page = await as(browser, ids.college);
  await page.goto("/desk/students?course=btech-cse&about=1");
  await expect(page.getByText("Demo college")).toBeVisible();
  const code = studentCode(ids.guest);
  const row = page.locator("tr", { hasText: code });
  await expect(row).toContainText("I build small apps");
  await expect(row).not.toContainText("Kiran"); // no name before consent
  await page.getByLabel(`Select student ${code}`).check();
  await page.getByRole("button", { name: /Shortlist or offer/ }).click();
  await page.getByRole("dialog").getByRole("textbox").fill("We liked what you wrote about building apps. Our CSE programme has a strong project culture.");
  await page.getByRole("dialog").getByRole("button", { name: "Shortlist", exact: true }).click();
  await expect(page.getByText(/Shortlisted 1 student/)).toBeVisible();
});

test("student sees the shortlist and chooses what to share", async ({ browser }) => {
  const page = await as(browser, ids.guest);
  await page.goto("/me#offers");
  const card = page.locator("article", { hasText: "Seatwise Demo University (sample)" });
  await expect(card.getByText("Shortlisted you")).toBeVisible();
  await card.getByRole("button", { name: "Yes, share my details" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Accept and share" }).click();
  await expect(page.getByText(/Receipt SW-/)).toBeVisible();
  const consents = await q(`select "fieldsShared" from "Consent" where "studentId" = $1`, [ids.guest]);
  expect(consents).toHaveLength(1);
});

test("college spends exactly one credit to open the contact", async ({ browser }) => {
  const before = await balance("DEMO-0001");
  const page = await as(browser, ids.college);
  await page.goto("/desk/contacts");
  const row = page.locator("tr", { hasText: studentCode(ids.guest) });
  await row.getByRole("button", { name: "Open · 1 credit" }).click();
  await expect(page.getByText("Kiran Test")).toBeVisible();
  expect(await balance("DEMO-0001")).toBe(before - 1);
});

test("real colleges never see demo students", async () => {
  const leaks = await q(`select count(*) as n from "Offer" o join "Institution" i on i.id = o."institutionId" join "User" u on u.id = o."studentId" where i."isDemo" = false and u."isDemo" = true`);
  expect(Number(leaks[0]!.n)).toBe(0);
});
