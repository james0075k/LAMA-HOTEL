import { describe, expect, it } from "vitest";
import { containsNul } from "./input-guard";

const NUL = "\u0000";

describe("containsNul", () => {
  it("finds NUL in strings, nested values, arrays and object keys", () => {
    expect(containsNul(`a${NUL}b`)).toBe(true);
    expect(containsNul({ guest: { name: ["ok", `x${NUL}`] } })).toBe(true);
    expect(containsNul({ [`k${NUL}`]: "v" })).toBe(true);
  });

  it("passes ordinary input, including Nepali text, HTML and SQL-looking strings", () => {
    expect(containsNul({ name: "चिया <b>", q: "' OR 1=1 --", n: 3, ok: true, none: null })).toBe(false);
    expect(containsNul(undefined)).toBe(false);
  });
});
