"use client";

import * as AccordionPrimitive from "@radix-ui/react-accordion";
import { Plus } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface AccordionItemData {
  id: string;
  question: ReactNode;
  answer: ReactNode;
}

interface AccordionProps {
  items: AccordionItemData[];
  /** Heading level for questions (keeps the page outline correct). */
  headingLevel?: 2 | 3 | 4;
  defaultOpen?: string[];
  className?: string;
}

/** FAQ accordion. Answers stay in the DOM (good for SEO/AEO and find-in-page). */
export function Accordion({ items, headingLevel = 3, defaultOpen, className }: AccordionProps) {
  const H = `h${String(headingLevel)}` as "h2" | "h3" | "h4";
  return (
    <AccordionPrimitive.Root
      type="multiple"
      {...(defaultOpen ? { defaultValue: defaultOpen } : {})}
      className={cn("border-hairline border-t", className)}
    >
      {items.map((item) => (
        <AccordionPrimitive.Item key={item.id} value={item.id} className="border-hairline border-b">
          <AccordionPrimitive.Header asChild>
            <H className="font-sans text-inherit">
              <AccordionPrimitive.Trigger
                className={cn(
                  "group text-lead text-tea-shade flex min-h-14 w-full items-center justify-between gap-4 py-4 text-start font-medium",
                  "hover:text-terrace transition-colors duration-150",
                )}
              >
                {item.question}
                <Plus
                  aria-hidden
                  strokeWidth={1.5}
                  className="text-terrace size-5 shrink-0 transition-transform duration-250 ease-(--ease-steep) group-data-[state=open]:rotate-45"
                />
              </AccordionPrimitive.Trigger>
            </H>
          </AccordionPrimitive.Header>
          <AccordionPrimitive.Content
            forceMount
            className={cn(
              "overflow-hidden data-[state=closed]:hidden",
              "data-[state=open]:animate-[accordion-down_var(--duration-menu)_var(--ease-mist)]",
            )}
          >
            <div className="text-ink measure pe-8 pb-5">{item.answer}</div>
          </AccordionPrimitive.Content>
        </AccordionPrimitive.Item>
      ))}
    </AccordionPrimitive.Root>
  );
}
