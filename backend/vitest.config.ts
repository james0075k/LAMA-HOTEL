import { defineConfig } from "vitest/config";

export default defineConfig({
  define: { __RELEASE_SHA__: JSON.stringify("test-sha") },
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}", "tests/**/*.test.ts"],
    // One shared test database → run files one after another; each test starts from empty tables.
    pool: "forks",
    fileParallelism: false,
    globalSetup: ["./tests/helpers/global-setup.ts"],
    setupFiles: ["./tests/helpers/env.ts"],
    testTimeout: 20_000,
    hookTimeout: 120_000,
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/generated/**", "src/server.ts", "src/worker.ts", "src/bootstrap.ts", "src/**/*.test.{ts,tsx}"],
      thresholds: { lines: 85, statements: 85, functions: 85, branches: 75 },
    },
  },
});
