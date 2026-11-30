import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SectionIntroProps {
  title: ReactNode;
  /** ≤ 2 sentences, answer-first (good for AEO). */
  intro?: ReactNode;
  action?: ReactNode;
  as?: "h1" | "h2" | "h3";
  align?: "start" | "center";
  id?: string;
  className?: string;
}

/** Section heading + short answer-first intro + one optional action. No eyebrow labels, no numbering. */
export function SectionIntro({
  title,
  intro,
  action,
  as: H = "h2",
  align = "start",
  id,
  className,
}: SectionIntroProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-12",
        align === "center" && "items-center text-center md:flex-col md:items-center",
        className,
      )}
    >
      <div className={cn("flex flex-col gap-3", align === "center" && "items-center")}>
        <H id={id} className={H === "h1" ? "text-h1" : H === "h2" ? "text-h2" : "text-h3"}>
          {title}
        </H>
        {intro && <p className="text-cloud-slate text-lead measure">{intro}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
