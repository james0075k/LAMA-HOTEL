import { readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const siteDir = join(process.cwd(), "src", "app", "[locale]", "(site)");

function findFiles(dir: string, name: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? findFiles(join(dir, e.name), name) : e.name === name ? [join(dir, e.name)] : [],
  );
}

describe("performance guards (Phase 7)", () => {
  it("public pages have no loading.tsx", () => {
    // A loading.tsx above a prerendered (ISR) page is baked into its static HTML: the skeleton paints first and the
    // real content sits in a hidden <div> until an inline script swaps it in → late LCP + a layout shift on phones.
    // Routes are prefetched, so client navigations don't need it either. See docs/SEO_GEO_AEO.md "Performance".
    const found = findFiles(siteDir, "loading.tsx").map((f) => relative(siteDir, f));
    expect(found).toEqual([]);
  });
});
