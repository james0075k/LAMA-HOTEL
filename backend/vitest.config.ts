import { defineConfig } from "vitest/config";

export default defineConfig({
  define: { __RELEASE_SHA__: JSON.stringify("test-sha") },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: ["src/generated/**", "src/server.ts", "src/worker.ts"],
    },
  },
});
