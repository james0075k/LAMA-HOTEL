"use client";

import * as TabsPrimitive from "@radix-ui/react-tabs";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface TabData {
  value: string;
  label: ReactNode;
  content: ReactNode;
}

/** Tabs with an underline indicator. Arrow keys move between tabs (Radix). */
export function Tabs({
  tabs,
  defaultValue,
  label,
  className,
}: {
  tabs: TabData[];
  defaultValue?: string;
  /** Accessible name for the tab list. */
  label: string;
  className?: string;
}) {
  return (
    <TabsPrimitive.Root defaultValue={defaultValue ?? tabs[0]?.value} className={className}>
      <TabsPrimitive.List
        aria-label={label}
        className="border-hairline -mx-1 flex [scrollbar-width:none] gap-1 overflow-x-auto border-b px-1"
      >
        {tabs.map((tab) => (
          <TabsPrimitive.Trigger
            key={tab.value}
            value={tab.value}
            className={cn(
              "text-cloud-slate relative min-h-12 shrink-0 px-4 font-medium whitespace-nowrap transition-colors duration-150",
              "hover:text-tea-shade data-[state=active]:text-tea-shade",
              "after:bg-first-flush after:absolute after:inset-x-3 after:-bottom-px after:h-0.5 after:origin-center after:scale-x-0 after:rounded-full after:transition-transform after:duration-250 after:ease-(--ease-steep)",
              "data-[state=active]:after:scale-x-100",
            )}
          >
            {tab.label}
          </TabsPrimitive.Trigger>
        ))}
      </TabsPrimitive.List>
      {tabs.map((tab) => (
        <TabsPrimitive.Content
          key={tab.value}
          value={tab.value}
          className="pt-6 data-[state=active]:animate-[fade-in_var(--duration-menu)_var(--ease-mist)]"
        >
          {tab.content}
        </TabsPrimitive.Content>
      ))}
    </TabsPrimitive.Root>
  );
}
