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

test("the student's access log shows the college that opened their details", async ({ browser }) => {
  const page = await as(browser, ids.guest);
  await page.goto("/me/privacy");
  await expect(page.getByText("Not even Seatwise staff can see it.")).toBeVisible();
  const log = page.locator("section, div").filter({ hasText: "Access log: who opened your data" }).last();
  await expect(log.getByText(/Seatwise Demo University \(Sample\) opened your/i)).toBeVisible();
});

test("student reports the college; admin warns it anonymously; the college sees the warning", async ({ browser }) => {
  const student = await as(browser, ids.guest);
  await student.goto("/me/privacy#contacts");
  await student.getByRole("button", { name: "Report this college" }).first().click();
  await student.getByLabel("What happened?").selectOption("TOO_MANY_CALLS");
  await student.getByLabel("Details (optional)").fill("They called me five times in one day after I said I would think about it.");
  await student.getByRole("button", { name: "Send report" }).click();
  await expect(student.getByText(/Reported\. Seatwise will review it/)).toBeVisible();

  const admin = await as(browser, ids.admin);
  await admin.goto("/admin/reports");
  await expect(admin.getByText("five times in one day")).toBeVisible();
  await admin.getByRole("button", { name: "Send anonymous warning" }).click();
  // The report leaves the open list and appears under "Warnings sent", not yet seen by the college.
  const sent = admin.locator("tr", { hasText: "Seatwise Demo University" }).filter({ hasText: "Too many calls or messages" });
  await expect(sent).toContainText("not yet");

  const college = await as(browser, ids.college);
  await college.goto("/desk");
  const warning = college.getByText(/Warning from Seatwise/);
  await expect(warning).toBeVisible();
  await expect(college.locator("main")).not.toContainText("five times in one day"); // the student's words stay with Seatwise
  await expect(college.locator("main")).not.toContainText("report created"); // no timing clue in the activity feed
  await college.getByRole("button", { name: "I have read this" }).click();
  await expect(warning).toHaveCount(0);
});

test("admin screens never show a student's phone number", async ({ browser }) => {
  await q(`update "StudentProfile" set phone = 'enc:v1:not-a-real-ciphertext' where "userId" = $1`, [ids.guest]);
  const admin = await as(browser, ids.admin);
  for (const path of ["/admin/students", "/admin/marketplace", "/admin/audit"]) {
    await admin.goto(path);
    await expect(admin.locator("main")).not.toContainText(`${ids.guest}@`);
    await expect(admin.locator("main")).not.toContainText("enc:v1:");
  }
});

test("real colleges never see demo students", async () => {
  const leaks = await q(`select count(*) as n from "Offer" o join "Institution" i on i.id = o."institutionId" join "User" u on u.id = o."studentId" where i."isDemo" = false and u."isDemo" = true`);
  expect(Number(leaks[0]!.n)).toBe(0);
});
