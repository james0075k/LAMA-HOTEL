import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Styleguide is 404 on production, so these run against local / preview / staging only.
const onProduction = /^https:\/\/(www\.)?yolmohotel\.com/.test(process.env.BASE_URL ?? "");

test.describe("design system", () => {
  test.skip(onProduction, "styleguide is hidden on production");

  for (const path of ["/", "/styleguide", "/ne/styleguide", "/rooms"]) {
    test(`axe: no serious or critical issues on ${path} @smoke`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
      const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(
        serious.map(
          (v) =>
            `${v.id}: ${v.help} → ${v.nodes
              .map((n) => n.target.join(" "))
              .slice(0, 3)
              .join(" | ")}`,
        ),
      ).toEqual([]);
    });
  }

  test("keyboard: skip link first, focus ring visible on the first control", async ({ page }) => {
    await page.goto("/styleguide");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to content" });
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await page.keyboard.press("Tab");
    const outline = await page.evaluate(() =>
      document.activeElement ? getComputedStyle(document.activeElement).outlineStyle : "none",
    );
    expect(outline).toBe("solid");
  });

  test("dialog traps focus and Escape returns focus to its trigger", async ({ page }) => {
    await page.goto("/styleguide");
    const trigger = page.getByRole("button", { name: "Open dialog" });
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Hold this room for 15 minutes?" });
    await expect(dialog).toBeVisible();
    for (let i = 0; i < 6; i++) await page.keyboard.press("Tab");
    expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("reduced motion: same content, nothing hidden", async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    const page = await context.newPage();
    await page.goto("/styleguide");
    await page.getByText("Content drifts out of the fog once").scrollIntoViewIfNeeded();
    await expect(page.getByText("Content drifts out of the fog once")).toBeVisible();
    // MistReveal must not leave content at opacity 0
    const opacity = await page
      .getByText("Content drifts out of the fog once")
      .evaluate((el) => getComputedStyle(el.parentElement as Element).opacity);
    expect(opacity).toBe("1");
    await context.close();
  });

  test("no horizontal overflow at 360px", async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width: 360, height: 780 } });
    for (const path of ["/", "/styleguide"]) {
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
    await page.close();
  });
});
