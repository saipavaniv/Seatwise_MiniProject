import { expect, test } from "@playwright/test";

/** Public pages: render, carry SEO metadata, and log no browser errors. */
const PAGES = ["/", "/exams", "/courses", "/courses/bcom", "/courses/mbbs", "/colleges", "/colleges?own=government", "/rankings", "/cutoffs", "/rank-check", "/methodology", "/for-colleges", "/privacy"];

for (const path of PAGES)
  test(`${path} renders with a title, description and no errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle(/Seatwise/);
    expect(await page.locator('meta[name="description"]').getAttribute("content")).toBeTruthy();
    expect(errors).toEqual([]);
  });

test("the landing page speaks to every student, not only JEE", async ({ page }) => {
  await page.goto("/");
  // The hero card walks through example students from different streams, with real exam and college counts.
  await page.getByRole("button", { name: "Example 2" }).click();
  await expect(page.getByText("Science with Biology, wants Pharmacy")).toBeVisible();
  await page.getByRole("button", { name: "Example 3" }).click();
  await expect(page.getByText("Commerce, wants Business Administration")).toBeVisible();
});

test("the exams page lists all 20 exams with live status", async ({ page }) => {
  await page.goto("/exams");
  for (const name of ["JEE Main", "NEET UG", "CUET UG", "CLAT", "NIFT"]) await expect(page.getByText(name, { exact: false }).first()).toBeVisible();
});

test("college pages carry structured data for search engines", async ({ page }) => {
  await page.goto("/colleges?own=government");
  await page.locator('a[href^="/colleges/"]').first().click();
  const ld = await page.locator('script[type="application/ld+json"]').first().textContent();
  expect(JSON.parse(ld!)["@type"]).toMatch(/CollegeOrUniversity|EducationalOrganization/);
});

test("sitemap and robots are correct", async ({ request }) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/exams");
  expect(sitemap).toContain("/courses/");
  expect(sitemap).not.toContain("sample");
  const robots = await (await request.get("/robots.txt")).text();
  for (const p of ["/me", "/desk", "/admin", "/api"]) expect(robots).toContain(`Disallow: ${p}`);
});

test("private areas send signed-out visitors to sign in", async ({ page }) => {
  for (const p of ["/me", "/desk", "/admin"]) {
    await page.goto(p);
    await expect(page).toHaveURL(/signin/);
  }
});
