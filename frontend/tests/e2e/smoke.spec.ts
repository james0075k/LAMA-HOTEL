import { expect, test } from "@playwright/test";

// Tag convention: "@smoke" = fast checks safe to run against any environment (Vercel preview, staging, production).
// Everything else is the full suite that runs against staging only.

const expectNoindex = process.env.EXPECT_NOINDEX
  ? process.env.EXPECT_NOINDEX === "1"
  : Boolean(process.env.BASE_URL && !/^https:\/\/(www\.)?yolmohotel\.com/.test(process.env.BASE_URL));

test.describe("@smoke", () => {
  test("home page loads without console errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    page.on("pageerror", (err) => errors.push(err.message));

    const res = await page.goto("/");
    expect(res?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    expect(errors).toEqual([]);
  });

  test("Nepali home page renders in Nepali", async ({ page }) => {
    await page.goto("/ne");
    await expect(page.locator("html")).toHaveAttribute("lang", "ne");
    // Nepali copy (Devanagari) — the hero headline comes from content/messages, so check the script, not a word.
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/[ऀ-ॿ]/);
  });

  test("robots header matches the environment", async ({ request }) => {
    const res = await request.get("/");
    const robots = res.headers()["x-robots-tag"] ?? "";
    if (expectNoindex) {
      expect(robots).toContain("noindex");
    } else {
      expect(robots).not.toContain("noindex");
    }
  });

  test("unknown locale path returns 404", async ({ request }) => {
    const res = await request.get("/this-page-does-not-exist");
    expect(res.status()).toBe(404);
  });
});
