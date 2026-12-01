import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CLIENT_NAMESPACES } from "@/lib/messages";

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : p.endsWith(".tsx") ? [p] : [];
  });

describe("client message namespaces", () => {
  it("every namespace a client component translates is shipped to the client", () => {
    const missing: string[] = [];
    for (const f of files("src")) {
      const src = readFileSync(f, "utf8");
      if (!src.startsWith('"use client"') || f.includes("styleguide")) continue;
      for (const m of src.matchAll(/useTranslations("([a-zA-Z]+)")/g)) {
        const ns = m[1] ?? "";
        if (!(CLIENT_NAMESPACES as readonly string[]).includes(ns)) missing.push(`${f}: ${ns}`);
      }
    }
    expect(missing).toEqual([]);
  });
});
