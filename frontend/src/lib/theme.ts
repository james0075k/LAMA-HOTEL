/*
 * Light / dark theme for the public site. <html data-theme="light|dark"> drives the token swap in tokens.css.
 * Default = the phone's setting; a choice made with the toggle is remembered in localStorage.
 */

export type Theme = "light" | "dark";
export const THEME_KEY = "yolmo-theme";

/** Browser bar colour per theme (= --color-mist). token-ok: <meta theme-color> needs literal colours. */
export const THEME_COLOR: Record<Theme, string> = { light: "#eef2ef", dark: "#13241b" }; // token-ok: meta colour

/**
 * Runs inline in <head> before first paint, so a dark-mode visitor never sees a white flash. Kept tiny and
 * dependency-free; any failure (storage blocked) leaves the light theme.
 */
export const themeScript = `(function(){try{var k=${JSON.stringify(THEME_KEY)},s=localStorage.getItem(k),t=s==="light"||s==="dark"?s:matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light",d=document.documentElement;d.dataset.theme=t;d.style.colorScheme=t}catch(e){}})()`;

export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
    m.setAttribute("content", THEME_COLOR[theme]);
  });
}

/** Remember an explicit choice. Storage can be blocked (private mode) — the theme still applies for this visit. */
export function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* ignore */
  }
}

export function savedTheme(): Theme | null {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === "light" || v === "dark" ? v : null;
  } catch {
    return null;
  }
}
