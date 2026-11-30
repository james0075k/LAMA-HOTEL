import { defineConfig } from "tsup";

// RELEASE_SHA is baked into the bundle so /v1/healthz can prove which release is running (deploy smoke test).
const releaseSha = process.env.RELEASE_SHA ?? "dev";

export default defineConfig({
  entry: ["src/server.ts", "src/worker.ts"],
  format: ["esm"],
  target: "node22",
  platform: "node",
  outDir: "dist",
  sourcemap: true,
  clean: true,
  splitting: false,
  define: { __RELEASE_SHA__: JSON.stringify(releaseSha) },
});
