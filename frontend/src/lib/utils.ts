import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge must know our custom theme tokens. Without this it reads `text-body` (a font size) and
 * `text-mist` (a colour) as the same group and silently drops one — e.g. invisible text on dark buttons.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["caption", "body", "lead", "h1", "h2", "h3", "h4", "display"],
      radius: ["input", "card", "glass"],
      shadow: ["glass", "float"],
      ease: ["mist", "steep"],
      font: ["display", "sans", "nepali"],
    },
  },
});

/** shadcn/ui class merge helper. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
