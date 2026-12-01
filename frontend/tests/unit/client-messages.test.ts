import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CLIENT_NAMESPACES, PAGE_SCOPED_NAMESPACES } from "@/lib/messages";

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : p.endsWith(".tsx") ? [p] : [];
  });

const clientFiles = files("src").filter((f) => readFileSync(f, "utf8").startsWith('"use client"'));
const namespacesIn = (src: string) => [...src.matchAll(/useTranslations\("([a-zA-Z]+)"\)/g)].map((m) => m[1] ?? "");

describe("client message namespaces", () => {
  it("finds the translations it is guarding (the scan itself works)", () => {
    const all = clientFiles.flatMap((f) => namespacesIn(readFileSync(f, "utf8")));
    expect(all).toContain("ui");
    expect(all.length).toBeGreaterThan(10);
  });

  it("every namespace a client component translates is shipped to the client", () => {
    const allowed: readonly string[] = [...CLIENT_NAMESPACES, ...PAGE_SCOPED_NAMESPACES];
    const missing = clientFiles
      .filter((f) => !f.includes("styleguide"))
      .flatMap((f) =>
        namespacesIn(readFileSync(f, "utf8"))
          .filter((ns) => !allowed.includes(ns))
          .map((ns) => `${f}: ${ns}`),
      );
    expect(missing).toEqual([]);
  });

  it("page-scoped namespaces are only used under a page-level provider (booking components)", () => {
    const outside = clientFiles
      .filter((f) => !/[\\/]booking[\\/]/.test(f))
      .flatMap((f) =>
        namespacesIn(readFileSync(f, "utf8"))
          .filter((ns) => (PAGE_SCOPED_NAMESPACES as readonly string[]).includes(ns))
          .map((ns) => `${f}: ${ns}`),
      );
    expect(outside).toEqual([]);
  });
});
