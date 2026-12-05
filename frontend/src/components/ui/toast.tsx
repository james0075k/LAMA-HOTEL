"use client";

import { Toaster as Sonner, toast } from "sonner";

/** Themed toasts. Copy rule: same verb as the action ("Send enquiry" → "Enquiry sent"). */
export function Toaster() {
  return (
    <Sonner
      position="bottom-center"
      offset={{ bottom: "calc(5.5rem + env(safe-area-inset-bottom))" }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "flex w-[min(92vw,24rem)] items-start gap-3 rounded-card bg-tea-shade px-4 py-3 text-mist shadow-float font-sans",
          title: "font-medium",
          description: "text-sm opacity-85",
          actionButton: "ms-auto rounded-full bg-first-flush px-3 py-1 text-sm font-medium text-on-gold",
          error: "bg-rhododendron",
        },
      }}
    />
  );
}

export { toast };
