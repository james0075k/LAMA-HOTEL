import { defineConfig, devices } from "@playwright/test";

// BASE_URL set → test a deployed site (staging, Vercel preview). Unset → build + start locally.
// HTTP_BASIC_AUTH="user:pass" for password-protected environments.
const baseURL = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const [username, password] = (process.env.HTTP_BASIC_AUTH ?? "").split(/:(.*)/s);
const isLocal = !process.env.BASE_URL;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [["html", { open: "never" }], ["github"]] : [["list"]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    ...(username && password ? { httpCredentials: { username, password } } : {}),
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile-chrome", use: { ...devices["Pixel 7"] } },
    ...(process.env.CI ? [{ name: "mobile-safari", use: { ...devices["iPhone 14"] } }] : []),
  ],
  ...(isLocal
    ? {
        webServer: {
          command: "pnpm build && pnpm start:standalone",
          url: baseURL,
          reuseExistingServer: true,
          timeout: 300_000,
        },
      }
    : {}),
});
