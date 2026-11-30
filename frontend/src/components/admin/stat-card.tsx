import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Admin KPI: "Arrivals today 6", "Occupancy 72%". Same tokens, no glass, calm and dense. */
export function StatCard({
  label,
  value,
  change,
  icon: Icon,
  className,
}: {
  label: string;
  value: string;
  /** e.g. { text: "+8% vs last week", trend: "up" } */
  change?: { text: string; trend: "up" | "down" | "flat" };
  icon?: LucideIcon;
  className?: string;
}) {
  return (
    <div className={cn("rounded-card border-hairline bg-surface flex flex-col gap-2 border p-5", className)}>
      <p className="text-cloud-slate flex items-center gap-2 text-sm">
        {Icon && <Icon aria-hidden className="text-terrace size-4" strokeWidth={1.5} />}
        {label}
      </p>
      <p className="text-h3 text-tea-shade font-display tabular-nums">{value}</p>
      {change && (
        <p
          className={cn(
            "text-sm",
            change.trend === "up" && "text-terrace",
            change.trend === "down" && "text-rhododendron",
            change.trend === "flat" && "text-cloud-slate",
          )}
        >
          {change.text}
        </p>
      )}
    </div>
  );
}
