import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import ne from "../../messages/ne.json";

interface Tree {
  [k: string]: Tree | string | boolean;
}
const keys = (o: Tree, p = ""): string[] =>
  Object.entries(o).flatMap(([k, v]) =>
    k === "_review" ? [] : typeof v === "object" ? keys(v, `${p}${k}.`) : [`${p}${k}`],
  );

describe("messages", () => {
  it("English and Nepali have exactly the same keys", () => {
    const a = keys(en);
    const b = new Set(keys(ne));
    expect(a.filter((k) => !b.has(k))).toEqual([]);
    expect([...b].filter((k) => !a.includes(k))).toEqual([]);
  });

  it('says "tasting", never "testing" (CLAUDE.md rule 11)', () => {
    expect(JSON.stringify(en)).not.toMatch(/\btesting\b/i);
  });

  it("uses FAQ, never Fax", () => {
    expect(JSON.stringify(en)).not.toMatch(/\bfax\b/i);
  });
});
