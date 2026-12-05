"use client";

import { Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { applyTheme, currentTheme, savedTheme, saveTheme, type Theme } from "@/lib/theme";
import { cn } from "@/lib/utils";

/**
 * Sun / moon toggle. Both icons are server-rendered and CSS shows the right one from <html data-theme>, so the
 * markup never depends on the theme (no hydration mismatch). Switching plays one "dusk falls" circle that spreads
 * from the button (View Transitions; instant with reduced motion or in browsers without it).
 */
export function ThemeToggle({ onPhoto }: { onPhoto: boolean }) {
  const t = useTranslations("nav");
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    setTheme(currentTheme());
    // Follow the phone's setting live until the guest makes their own choice.
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e: MediaQueryListEvent) => {
      if (savedTheme()) return;
      const next: Theme = e.matches ? "dark" : "light";
      applyTheme(next);
      setTheme(next);
    };
    mq.addEventListener("change", onChange);
    return () => {
      mq.removeEventListener("change", onChange);
    };
  }, []);

  const toggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    const next: Theme = currentTheme() === "dark" ? "light" : "dark";
    const swap = () => {
      applyTheme(next);
      saveTheme(next);
      setTheme(next);
    };
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || typeof document.startViewTransition !== "function") {
      swap();
      return;
    }
    const r = e.currentTarget.getBoundingClientRect();
    const root = document.documentElement;
    root.style.setProperty("--dusk-x", `${String(r.left + r.width / 2)}px`);
    root.style.setProperty("--dusk-y", `${String(r.top + r.height / 2)}px`);
    document.startViewTransition(swap);
  };

  const label = theme === null ? t("themeToggle") : theme === "dark" ? t("themeToLight") : t("themeToDark");
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className={cn(
        "relative inline-flex size-11 shrink-0 items-center justify-center rounded-full",
        "transition-[background-color,transform] duration-150 ease-(--ease-steep) active:scale-95",
        onPhoto ? "text-on-photo hover:bg-white/10" : "text-tea-shade hover:bg-wash",
      )}
    >
      <Sun aria-hidden strokeWidth={1.5} className="theme-icon-sun size-5" />
      <Moon aria-hidden strokeWidth={1.5} className="theme-icon-moon size-5" />
    </button>
  );
}
