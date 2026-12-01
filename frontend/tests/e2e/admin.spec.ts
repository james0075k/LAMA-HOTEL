import AxeBuilder from "@axe-core/playwright";
import { expect, request as pwRequest, test, type APIRequestContext, type Page } from "@playwright/test";

/*
 * Staff dashboard per role (yolmo-admin-dashboard): allowed actions work in the UI, forbidden ones are hidden in the
 * UI AND refused by the API (403) when called directly. Needs the API + seeded owner (E2E_OWNER_EMAIL/PASSWORD).
 */

const OWNER = {
  email: process.env.E2E_OWNER_EMAIL ?? "owner@e2e.test",
  password: process.env.E2E_OWNER_PASSWORD ?? "e2e-owner-passphrase-123",
};
const STAFF = {
  FRONT_DESK: { email: "desk@e2e.test", password: "front desk passphrase 1", name: "Desk E2E" },
  CONTENT_EDITOR: { email: "editor@e2e.test", password: "content editor passphrase 1", name: "Editor E2E" },
  MANAGER: { email: "manager@e2e.test", password: "manager passphrase 1", name: "Manager E2E" },
} as const;
type StaffRole = keyof typeof STAFF;

const csrfOf = async (ctx: APIRequestContext) =>
  decodeURIComponent((await ctx.storageState()).cookies.find((c) => c.name.endsWith("_csrf"))?.value ?? "");

/** API session for a user (cookies kept in the context). */
async function apiAs(baseURL: string, email: string, password: string) {
  const ctx = await pwRequest.newContext({ baseURL });
  const res = await ctx.post("/v1/auth/login", { data: { email, password } });
  expect(res.status(), `login ${email}`).toBe(200);
  return { ctx, csrf: await csrfOf(ctx) };
}

test.describe.configure({ mode: "serial" });

test.beforeAll(async ({ baseURL }) => {
  const { ctx, csrf } = await apiAs(baseURL ?? "", OWNER.email, OWNER.password);
  for (const [role, s] of Object.entries(STAFF)) {
    const res = await ctx.post("/v1/admin/users", {
      headers: { "x-csrf-token": csrf },
      data: { email: s.email, name: s.name, role, password: s.password },
    });
    expect([201, 409]).toContain(res.status());
  }
  await ctx.dispose();
});

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/admin/login"));
}
const as = (page: Page, role: StaffRole) => signIn(page, STAFF[role].email, STAFF[role].password);

async function noSeriousA11y(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    violations
      .filter((v) => v.impact === "serious" || v.impact === "critical")
      .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`),
  ).toEqual([]);
}

/** The visible admin navigation (phones / portrait tablets: open the menu first). */
async function nav(page: Page) {
  const open = page.getByRole("button", { name: "Open menu" });
  if (await open.isVisible()) await open.click();
  return page.getByRole("navigation", { name: "Admin" }).filter({ visible: true }).first();
}

test("signed-out visitors are sent to the sign-in page, never indexed @smoke", async ({ page }) => {
  const res = await page.goto("/admin/bookings?status=CONFIRMED");
  await expect(page).toHaveURL(/\/admin\/login\?next=%2Fadmin%2Fbookings/);
  expect(res?.headers()["x-robots-tag"]).toContain("noindex");
  await expect(page.getByRole("heading", { name: "Staff sign-in" })).toBeVisible();
});

test("owner sees every area; key screens pass axe", async ({ page }) => {
  await signIn(page, OWNER.email, OWNER.password);
  await expect(page.getByRole("heading", { level: 1, name: "Today" })).toBeVisible();
  for (const item of [
    "Bookings",
    "Room calendar",
    "Rates",
    "Website content",
    "Staff accounts",
    "Settings",
    "Activity log",
    "Reports",
  ]) {
    await expect((await nav(page)).getByRole("link", { name: item })).toBeVisible();
  }
  await noSeriousA11y(page);
  for (const [path, heading] of [
    ["/admin/bookings", "Bookings"],
    ["/admin/calendar", "Room calendar"],
    ["/admin/rates", "Rates"],
    ["/admin/content", "Website content"],
    ["/admin/reports", "Reports"],
  ] as const) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await noSeriousA11y(page);
  }
});

test("front desk: walk-in booking → check in → check out; no rates, no staff accounts (UI and API)", async ({
  page,
  baseURL,
}) => {
  await as(page, "FRONT_DESK");
  await expect(page.getByRole("heading", { level: 1, name: "Today" })).toBeVisible();
  await expect((await nav(page)).getByRole("link", { name: "Rates" })).toHaveCount(0);
  await expect((await nav(page)).getByRole("link", { name: "Staff accounts" })).toHaveCount(0);

  await page.getByRole("link", { name: "New booking" }).first().click();
  await expect(page.getByRole("heading", { name: "New booking" })).toBeVisible();
  await page.locator('input[name="room"]:not([disabled])').first().check();
  await page.getByLabel("Full name").fill("Walk-in E2E");
  await page.getByLabel(/^Phone/).fill("+977 9811111111");
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await expect(page).toHaveURL(/\/admin\/bookings\/[a-z0-9]+$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Booking YLM-");
  await expect(page.getByText("Confirmed", { exact: true }).first()).toBeVisible();
  await noSeriousA11y(page);

  // Arrives today → check in.
  await page.getByRole("button", { name: "Check in" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Check in" }).click();
  await expect(page.getByText("In house", { exact: true }).first()).toBeVisible();
  // Leaving early frees tonight's room again (repeated runs never fill the hotel).
  await page.getByRole("button", { name: "Check out" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Check out" }).click();
  await expect(page.getByText("Checked out", { exact: true }).first()).toBeVisible();

  // Bypassing the UI doesn't help: the API refuses.
  const { ctx, csrf } = await apiAs(baseURL ?? "", STAFF.FRONT_DESK.email, STAFF.FRONT_DESK.password);
  expect(
    (
      await ctx.put("/v1/admin/rates", {
        headers: { "x-csrf-token": csrf },
        data: { ratePlanIds: ["x"], dates: ["2030-01-01"], closed: true },
      })
    ).status(),
  ).toBe(403);
  expect((await ctx.get("/v1/admin/users")).status()).toBe(403);
  expect((await ctx.get("/v1/admin/reports?from=2026-01-01&to=2026-01-31")).status()).toBe(403);
  await ctx.dispose();
});

test("content editor: edits page text; can't open bookings (UI and API)", async ({ page, baseURL }) => {
  await as(page, "CONTENT_EDITOR");
  await expect(page).toHaveURL(/\/admin\/content/);
  await expect((await nav(page)).getByRole("link", { name: "Bookings" })).toHaveCount(0);

  await page.getByRole("button", { name: "About", exact: true }).click();
  const card = page.locator("section").filter({ has: page.getByRole("heading", { name: "Why “Yolmo”" }) });
  const text = `Yolmo means a valley sheltered from the wind (${String(Date.now())}).`;
  await card.getByRole("textbox", { name: "English", exact: true }).fill(text);
  await card.getByRole("button", { name: "Save and publish" }).click();
  await expect(page.getByText("“Why “Yolmo”” saved — live within a minute")).toBeVisible();
  await page.reload();
  await expect(
    page
      .locator("section")
      .filter({ has: page.getByRole("heading", { name: "Why “Yolmo”" }) })
      .getByRole("textbox", { name: "English", exact: true }),
  ).toHaveValue(text);
  await noSeriousA11y(page);

  await page.goto("/admin/bookings");
  // Next.js also renders a route-announcer alert: match ours by its text.
  await expect(page.getByRole("alert").filter({ hasText: "Your role can't open this page" })).toBeVisible();
  const { ctx } = await apiAs(baseURL ?? "", STAFF.CONTENT_EDITOR.email, STAFF.CONTENT_EDITOR.password);
  expect((await ctx.get("/v1/admin/bookings")).status()).toBe(403);
  await ctx.dispose();
});

test("manager: bulk price change on the rates calendar, then back to base", async ({ page }) => {
  await as(page, "MANAGER");
  await page.goto("/admin/rates");
  await expect(page.getByRole("heading", { level: 1, name: "Rates" })).toBeVisible();
  const cells = page
    .getByRole("region", { name: /^Rates for / })
    .getByRole("button", { pressed: false })
    .filter({ hasText: /^\d/ });
  await cells.nth(10).click();
  await cells.nth(11).click();
  await expect(page.getByText("2 nights selected")).toBeVisible();
  await page.getByLabel("Price per night").fill("15000");
  await page.getByRole("button", { name: "Set price" }).click();
  await expect(page.getByText("2 nights set to NPR 15,000")).toBeVisible();
  await expect(page.getByRole("button", { name: /NPR 15,000\b/ }).first()).toBeVisible();
  // Undo.
  for (const b of await page.getByRole("button", { name: /NPR 15,000\b/ }).all()) await b.click();
  await page.getByRole("button", { name: "Back to base rate" }).click();
  await expect(page.getByText(/nights? back to base rate/)).toBeVisible();
});
