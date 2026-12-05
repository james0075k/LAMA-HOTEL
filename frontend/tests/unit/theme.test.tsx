import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { THEME_KEY, themeScript } from "@/lib/theme";
import { renderIntl } from "./test-utils";

function mockSystemDark(dark: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: query.includes("dark") ? dark : false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

const root = document.documentElement;
// eslint-disable-next-line @typescript-eslint/no-implied-eval -- runs the exact inline <head> script under test
const runScript = new Function(themeScript) as () => void;

beforeEach(() => {
  localStorage.clear();
  delete root.dataset.theme;
  root.style.colorScheme = "";
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("pre-paint theme script", () => {
  it("follows the phone's setting when the guest hasn't chosen", () => {
    mockSystemDark(true);
    runScript();
    expect(root.dataset.theme).toBe("dark");
    expect(root.style.colorScheme).toBe("dark");
  });

  it("a saved choice beats the phone's setting; junk in storage is ignored", () => {
    mockSystemDark(true);
    localStorage.setItem(THEME_KEY, "light");
    runScript();
    expect(root.dataset.theme).toBe("light");

    localStorage.setItem(THEME_KEY, "<script>");
    mockSystemDark(false);
    runScript();
    expect(root.dataset.theme).toBe("light");
  });
});

describe("ThemeToggle", () => {
  it("switches theme, remembers it and names the next action", async () => {
    mockSystemDark(false);
    root.dataset.theme = "light";
    renderIntl(<ThemeToggle onPhoto={false} />);
    const button = await screen.findByRole("button", { name: "Switch to dark theme" });

    await userEvent.click(button);
    expect(root.dataset.theme).toBe("dark");
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");
    expect(button).toHaveAccessibleName("Switch to light theme");

    await userEvent.click(button);
    expect(root.dataset.theme).toBe("light");
    expect(localStorage.getItem(THEME_KEY)).toBe("light");
  });

  it("renders both icons so server HTML never depends on the theme (CSS picks one)", () => {
    mockSystemDark(false);
    const { container } = renderIntl(<ThemeToggle onPhoto />);
    expect(container.querySelector(".theme-icon-sun")).not.toBeNull();
    expect(container.querySelector(".theme-icon-moon")).not.toBeNull();
  });
});

describe("dark-theme guards", () => {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (p.endsWith(".tsx")) files.push(p);
    }
  };
  walk("src/components");
  walk("src/app/[locale]");

  it("gold fills always use text-on-gold (text-ink turns light in the dark theme)", () => {
    const bad = files.flatMap((f) =>
      readFileSync(f, "utf8")
        .split("\n")
        .filter((l) => /(?<![:\w-])bg-first-flush(?![\w/-])/.test(l) && /\btext-ink\b/.test(l))
        .map((l) => `${f}: ${l.trim()}`),
    );
    expect(bad).toEqual([]);
  });

  it("no class refers to a colour token that doesn't exist (e.g. the old text-paper)", () => {
    const tokens = readFileSync("src/styles/tokens.css", "utf8");
    const known = new Set([...tokens.matchAll(/--color-([a-z-]+):/g)].map((m) => m[1]));
    const used = new Set(
      files.flatMap((f) =>
        [...readFileSync(f, "utf8").matchAll(/\b(?:text|bg|border)-(paper|ink|mist|surface|band|on-band|shade|on-gold)\b/g)].map(
          (m) => m[1],
        ),
      ),
    );
    expect([...used].filter((c) => !known.has(c))).toEqual([]);
  });
});
