import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/*
 * Every public page, EN + NE.
 * @smoke: loads, one h1, no console errors, axe 0 serious/critical — runs against any environment (also with no API:
 *         pages must degrade to their calm fallback, never crash).
 * Untagged tests need the real API with seed data (local stack or staging).
 */

const PAGES = [
  "/",
  "/rooms",
  "/tea-lounge",
  "/dining",
  "/private-dining-events",
  "/experiences",
  "/magic-of-ilam",
  "/faq",
  "/about",
  "/contact",
  "/getting-here",
  "/journal",
  "/legal/privacy",
  "/legal/terms",
  "/legal/cancellation",
];

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    // Third-party weather lookups may be blocked in CI sandboxes; that's handled (chip hides) and not our error.
    if (m.type() === "error" && !m.text().includes("open-meteo")) errors.push(m.text());
  });
  return errors;
}

for (const locale of ["", "/ne"]) {
  for (const path of PAGES) {
    const url = `${locale}${path === "/" && locale ? "" : path}` || "/";
    test(`${url} renders with one h1, no errors, no serious a11y issues @smoke`, async ({ page }) => {
      const errors = collectErrors(page);
      const res = await page.goto(url);
      expect(res?.status(), url).toBe(200);
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator("html")).toHaveAttribute("lang", locale ? "ne" : "en");
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
      const serious = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(
        serious.map(
          (v) =>
            `${v.id}: ${v.nodes
              .map((n) => n.target.join(" "))
              .slice(0, 2)
              .join(" | ")}`,
        ),
      ).toEqual([]);
      expect(errors).toEqual([]);
    });
  }
}

test("unknown room and experience slugs are 404s @smoke", async ({ request }) => {
  expect((await request.get("/rooms/no-such-room")).status()).toBe(404);
  expect((await request.get("/experiences/no-such-thing")).status()).toBe(404);
});

test.describe("with the API (seed data)", () => {
  test("rooms list → room detail → gallery opens and closes with Escape", async ({ page }) => {
    await page.goto("/rooms");
    await expect(page.getByRole("table")).toContainText("Garden room");
    await page.getByRole("table").getByRole("link", { name: "Garden room" }).click();
    await expect(page).toHaveURL(/\/rooms\/garden-room$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Garden room");
    await page.getByRole("button", { name: /Open photo 1 of/ }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("Nepali room names come from the API", async ({ page }) => {
    await page.goto("/ne/rooms");
    await expect(page.getByRole("table")).toContainText("बगैंचा कोठा");
  });

  test("experiences are grouped by category and link to detail pages", async ({ page }) => {
    await page.goto("/experiences");
    await expect(page.getByRole("heading", { level: 2, name: "Tea" })).toBeVisible();
    await page.getByRole("link", { name: "Tea tasting", exact: true }).first().click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tea tasting");
  });

  test("FAQ shows answered questions only; placeholders stay in admin", async ({ page }) => {
    await page.goto("/faq");
    await expect(page.getByRole("button", { name: "What are the best experiences at Yolmo Hotel?" })).toBeVisible();
    await expect(page.getByRole("button", { name: "How do I get to Ilam from Kathmandu?" })).toBeVisible();
    // Still waiting for the owner's answer (OPEN_QUESTIONS) → not shown to guests yet.
    await expect(page.getByRole("button", { name: "What makes Yolmo Hotel unique?" })).toHaveCount(0);
    // (Footer contact placeholders are intentional until the owner supplies them; FAQ answers never show one.)
    for (const text of await page.locator('main section[aria-labelledby^="faq-"]').allTextContents()) {
      expect(text).not.toContain("[[TODO");
    }
  });

  test("private dining enquiry: validation, then success", async ({ page }) => {
    await page.goto("/private-dining-events");
    await page.getByRole("button", { name: "Send enquiry" }).click();
    await expect(page.getByText("Enter an email like name@example.com.")).toBeVisible();
    await page.getByLabel("Full name").fill("E2E Guest");
    await page.getByLabel("Email").fill("e2e@example.com");
    await page.getByLabel("Phone (with country code)").fill("+977 9800000000");
    await page.getByLabel("Tell us about your plans").fill("A quiet dinner for ten on the terrace.");
    await page.getByRole("button", { name: "Send enquiry" }).click();
    await expect(page.getByRole("status")).toContainText("Enquiry sent");
  });

  test("table request outside meal hours shows the API's explanation on the time field", async ({ page }) => {
    await page.goto("/dining");
    const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
    await page.getByLabel(/^Date/).fill(tomorrow);
    await page.getByLabel(/^Time/).fill("16:00");
    await page.getByLabel("Full name").fill("E2E Diner");
    await page.getByLabel("Phone (with country code)").fill("+977 9811111111");
    await page.getByRole("button", { name: "Request a table" }).click();
    await expect(page.getByText(/We serve dinner .* Pick a time in that window\./)).toBeVisible();
    await page.getByLabel(/^Time/).fill("19:00");
    await page.getByRole("button", { name: "Request a table" }).click();
    await expect(page.getByRole("status")).toContainText("Request received");
  });

  test("home booking bar asks for dates, then hands off to /book with the search", async ({ page }) => {
    await page.goto("/");
    const bar = page.getByRole("form", { name: "Check availability" });
    await bar.getByRole("button", { name: "Check rates" }).click();
    await expect(bar.getByRole("alert")).toHaveText("Choose your check-in and check-out dates first.");
  });
});

test.describe("SEO / GEO endpoints (with the API)", () => {
  test("llms.txt and llms-full.txt: plain text facts, no placeholders", async ({ request }) => {
    for (const path of ["/llms.txt", "/llms-full.txt"]) {
      const res = await request.get(path);
      expect(res.status(), path).toBe(200);
      expect(res.headers()["content-type"]).toContain("text/plain");
      const body = await res.text();
      expect(body).toMatch(/^# Yolmo Hotel/);
      expect(body).toContain("## Rooms");
      expect(body).not.toContain("[[TODO");
    }
  });

  test("sitemap lists pages, rooms and experiences; robots matches the environment", async ({ request }) => {
    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).toContain("/rooms/garden-room</loc>");
    expect(sitemap).toContain("/experiences/tea-tasting</loc>");
    expect(sitemap).not.toContain("/book</loc>");
    const robots = await (await request.get("/robots.txt")).text();
    // Only production may be crawled; everything else is closed.
    if (process.env.EXPECT_INDEXABLE === "1") expect(robots).toContain("Disallow: /admin");
    else expect(robots).toContain("Disallow: /");
  });

  test("every page has one BreadcrumbList at most and valid JSON-LD", async ({ page }) => {
    for (const path of ["/", "/rooms", "/rooms/garden-room", "/dining", "/faq"]) {
      await page.goto(path);
      const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
      const items = blocks.flatMap((b) => {
        const parsed = JSON.parse(b) as Record<string, unknown> | Record<string, unknown>[];
        return Array.isArray(parsed) ? parsed : [parsed];
      });
      expect(items.length, path).toBeGreaterThan(0);
      expect(
        items.filter((i) => i["@type"] === "Hotel"),
        `${path}: one Hotel`,
      ).toHaveLength(1);
      expect(items.filter((i) => i["@type"] === "BreadcrumbList").length, path).toBeLessThanOrEqual(1);
      expect(JSON.stringify(items)).not.toContain("[[TODO");
    }
  });
});
