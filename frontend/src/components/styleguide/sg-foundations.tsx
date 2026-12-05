"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { SgLabel, SgSection } from "./sg-section";

const colours = [
  { token: "tea-shade", cls: "bg-tea-shade", text: "text-mist" },
  { token: "terrace", cls: "bg-terrace", text: "text-mist" },
  { token: "mist", cls: "bg-mist border border-hairline", text: "text-ink" },
  { token: "surface", cls: "bg-surface border border-hairline", text: "text-ink" },
  { token: "first-flush", cls: "bg-first-flush", text: "text-on-gold" },
  { token: "rhododendron", cls: "bg-rhododendron", text: "text-on-photo" },
  { token: "cloud-slate", cls: "bg-cloud-slate", text: "text-on-photo" },
  { token: "ink", cls: "bg-ink", text: "text-mist" },
] as const;

/** Reads the live token values so the page can never drift from tokens.css. */
function useTokenValues(names: readonly string[]): Record<string, string> {
  const [values, setValues] = useState<Record<string, string>>({});
  useEffect(() => {
    const style = getComputedStyle(document.documentElement);
    setValues(Object.fromEntries(names.map((n) => [n, style.getPropertyValue(`--color-${n}`).trim()])));
  }, [names]);
  return values;
}

const tokenNames = colours.map((c) => c.token);

export function SgFoundations() {
  const t = useTranslations("styleguide");
  const values = useTokenValues(tokenNames);

  return (
    <>
      <SgSection id="colour" title={t("sections.colour")}>
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {colours.map((c) => (
            <li key={c.token} className="flex flex-col gap-2">
              <div className={cn("rounded-card flex aspect-[4/3] items-end p-3 text-sm", c.cls, c.text)}>Aa</div>
              <p className="text-tea-shade text-sm font-medium">--color-{c.token}</p>
              <p className="text-cloud-slate font-mono text-xs">{values[c.token] ?? "…"}</p>
            </li>
          ))}
        </ul>
      </SgSection>

      <SgSection id="type" title={t("sections.type")}>
        <div className="flex flex-col gap-6">
          <p className="text-display font-display text-tea-shade">{t("type.display")}</p>
          <p className="text-h1 font-display text-tea-shade">{t("type.h1")}</p>
          <p className="text-h2 font-display text-tea-shade">{t("type.h2")}</p>
          <p className="text-h3 font-display text-tea-shade">{t("type.h3")}</p>
          <p className="text-h4 font-display text-tea-shade">{t("type.h4")}</p>
          <p className="text-lead text-cloud-slate measure">{t("type.lead")}</p>
          <p className="measure">{t("type.body")}</p>
          <p className="text-caption text-cloud-slate">{t("type.caption")}</p>
          <p lang="ne" className="font-nepali text-lead">
            {t("type.nepali")}
          </p>
        </div>
      </SgSection>

      <SgSection id="shape" title={t("sections.shape")}>
        <div className="grid gap-6 sm:grid-cols-4">
          {(
            [
              ["rounded-input", t("shape.input")],
              ["rounded-card", t("shape.card")],
              ["rounded-glass", t("shape.glass")],
              ["rounded-full", t("shape.pill")],
            ] as const
          ).map(([cls, label]) => (
            <div key={cls}>
              <SgLabel>{label}</SgLabel>
              <div className={cn("bg-surface border-hairline-strong h-24 border", cls)} />
            </div>
          ))}
        </div>
      </SgSection>
    </>
  );
}
