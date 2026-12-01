import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/*
 * Full booking flows against the API + mock gateways (backend: `pnpm mock:gateway`, API with KHALTI_/ESEWA_/CARD_
 * pointing at it, DB seeded with SEED_DEMO_SLOTS=true). Runs in the CI "e2e" job and locally; not part of @smoke.
 * Each test books a random date far ahead so repeated runs never run out of rooms.
 */

const iso = (d: Date) => d.toISOString().slice(0, 10);
/** Demo experience sessions are seeded for the next 60 days only: `soon` keeps the stay inside that window. */
function stay(nights = 2, soon = false) {
  const offset = soon ? 5 + Math.floor(Math.random() * 45) : 30 + Math.floor(Math.random() * 300);
  const start = new Date(Date.now() + offset * 86_400_000);
  return { checkIn: iso(start), checkOut: iso(new Date(start.getTime() + nights * 86_400_000)) };
}

async function noSeriousA11y(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  const serious = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
}

async function chooseRoom(page: Page, { checkIn, checkOut }: { checkIn: string; checkOut: string }) {
  await page.goto(`/book?checkIn=${checkIn}&checkOut=${checkOut}&adults=2`);
  await expect(page.getByRole("heading", { name: "Choose your room" })).toBeVisible();
  await noSeriousA11y(page);
  await page
    .getByRole("article", { name: "Garden room" })
    .getByRole("button", { name: "Choose this rate" })
    .first()
    .click();
  await expect(page.getByRole("heading", { name: "Add an experience" })).toBeVisible();
}

async function fillDetails(page: Page, method: "Khalti" | "eSewa" | "Card (Visa, Mastercard)") {
  await expect(page.getByRole("heading", { name: "Your details" })).toBeVisible();
  await expect(page.getByText(/left to complete your booking/).first()).toBeVisible();
  await page.getByLabel("Full name").fill("E2E Guest");
  await page.getByLabel(/^Email/).fill("e2e-guest@example.com");
  await page.getByLabel(/^Phone/).fill("+977 9800000000");
  await page.getByRole("radio", { name: method }).check();
  await page.getByRole("checkbox", { name: /booking terms/ }).check();
}

async function expectConfirmed(page: Page) {
  await expect(page).toHaveURL(/\/book\/confirmation\?ref=YLM-/);
  await expect(page.getByRole("heading", { name: "You're booked. We'll see you in Ilam." })).toBeVisible();
  await expect(page.getByText(/^YLM-[2-9A-HJ-NP-Z]{5}$/)).toBeVisible();
}

test.describe("booking (API + mock gateways)", () => {
  test("room + tea tasting with Khalti → confirmed → manage → cancel with refund", async ({ page }) => {
    await chooseRoom(page, stay(2, true));
    await noSeriousA11y(page);
    // Each Add button is named after its experience (screen readers hear which one).
    await page.getByRole("button", { name: "Add Tea tasting", exact: true }).click();
    await page.getByRole("button", { name: "Continue with 1 experience" }).click();

    await fillDetails(page, "Khalti");
    await noSeriousA11y(page);
    // The summary shows the server's price lines, including the experience.
    await expect(page.getByRole("complementary", { name: "Your booking" })).toContainText("VAT 13%");
    await page.getByRole("button", { name: /^Pay NPR/ }).click();

    // Mock Khalti page
    await expect(page.getByRole("heading", { name: "Khalti (test)" })).toBeVisible();
    await page.getByRole("button", { name: /^Pay Rs\./ }).click();

    await expectConfirmed(page);
    await noSeriousA11y(page);
    await page.getByRole("link", { name: "View or manage your booking" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Booking YLM-");
    await page.getByRole("button", { name: "Cancel booking" }).click();
    const dialog = page.getByRole("dialog", { name: "Cancel this booking?" });
    await expect(dialog).toContainText("full refund");
    await dialog.getByRole("button", { name: "Yes, cancel booking" }).click();
    await expect(page.getByText("Cancelled", { exact: true })).toBeVisible();
    await expect(page.getByText("Refund due")).toBeVisible();
  });

  test("eSewa (signed form POST) → confirmed", async ({ page }) => {
    await chooseRoom(page, stay(1));
    await page.getByRole("button", { name: "Continue to your details" }).click();
    await fillDetails(page, "eSewa");
    await page.getByRole("button", { name: /^Pay NPR/ }).click();
    await expect(page.getByRole("heading", { name: "eSewa (test)" })).toBeVisible();
    await page.getByRole("button", { name: /^Pay Rs\./ }).click();
    await expectConfirmed(page);
  });

  test("a declined card keeps the hold; paying again works", async ({ page }) => {
    await chooseRoom(page, stay());
    await page.getByRole("button", { name: "Continue to your details" }).click();
    await fillDetails(page, "Card (Visa, Mastercard)");
    await page.getByRole("button", { name: /^Pay NPR/ }).click();
    await page.getByRole("button", { name: "Cancel payment" }).click();

    await expect(page.getByRole("heading", { name: "Your payment didn't go through" })).toBeVisible();
    await page.getByRole("link", { name: "Try paying again" }).click();
    // The guest's details are still there (sessionStorage), only terms + method need confirming again.
    await expect(page.getByLabel("Full name")).toHaveValue("E2E Guest");
    await page.getByRole("radio", { name: "Card (Visa, Mastercard)" }).check();
    await page.getByRole("checkbox", { name: /booking terms/ }).check();
    await page.getByRole("button", { name: /^Pay NPR/ }).click();
    await page.getByRole("button", { name: /^Pay NPR/ }).click(); // on the mock card page
    await expectConfirmed(page);
  });

  test("back button from payment details returns to the same hold, not a new one", async ({ page }) => {
    await chooseRoom(page, stay());
    await page.getByRole("button", { name: "Continue to your details" }).click();
    await expect(page.getByRole("heading", { name: "Your details" })).toBeVisible();
    const first = new URL(page.url()).searchParams.get("ref");
    await page.goBack();
    await expect(page.getByRole("heading", { name: "Add an experience" })).toBeVisible();
    await page.getByRole("button", { name: "Continue to your details" }).click();
    await expect(page.getByRole("heading", { name: "Your details" })).toBeVisible();
    expect(new URL(page.url()).searchParams.get("ref")).toBe(first);
  });

  test("an experience booked on its own page, paid by card", async ({ page }) => {
    await page.goto("/experiences/tea-tasting");
    await expect(page.getByRole("heading", { name: "Book this experience" })).toBeVisible();
    await page.getByRole("button", { name: "Continue to payment" }).click();
    await fillDetails(page, "Card (Visa, Mastercard)");
    await page.getByRole("button", { name: /^Pay NPR/ }).click();
    await page.getByRole("button", { name: /^Pay NPR/ }).click();
    await expectConfirmed(page);
  });

  test("the search step works in Nepali", async ({ page }) => {
    const { checkIn, checkOut } = stay();
    await page.goto(`/ne/book?checkIn=${checkIn}&checkOut=${checkOut}&adults=2`);
    await expect(page.getByRole("heading", { name: "आफ्नो कोठा छान्नुहोस्" })).toBeVisible();
    await noSeriousA11y(page);
  });
});
