"use client";

import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import type { ReactNode } from "react";

/** Supplementary hint only — never the sole place important information lives (touch has no hover). */
export function Tooltip({ content, children }: { content: ReactNode; children: ReactNode }) {
  return (
    <TooltipPrimitive.Provider delayDuration={300}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content
            sideOffset={6}
            className="bg-tea-shade text-mist rounded-input text-caption z-50 max-w-64 px-2.5 py-1.5 data-[state=delayed-open]:animate-[fade-in_var(--duration-hover)_var(--ease-mist)]"
          >
            {content}
            <TooltipPrimitive.Arrow className="fill-tea-shade" />
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
}
