import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function SgSection({
  id,
  title,
  children,
  className,
}: {
  id: string;
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-labelledby={`sg-${id}`}
      className={cn("container-site section-y border-hairline border-t", className)}
    >
      <h2 id={`sg-${id}`} className="text-h2 mb-10">
        {title}
      </h2>
      {children}
    </section>
  );
}

export function SgLabel({ children }: { children: ReactNode }) {
  return <p className="text-cloud-slate mb-3 text-sm font-medium">{children}</p>;
}
