"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ReactNode, type RefObject } from "react";
import { useLenisLock } from "@/hooks/use-lenis-lock";
import { cn } from "@/lib/utils";
import { overlayClasses } from "./dialog";

const sides = {
  /** Mobile booking, filters: slides up, rounded top. */
  bottom:
    "inset-x-0 bottom-0 max-h-[92dvh] rounded-t-glass pb-[max(1.5rem,env(safe-area-inset-bottom))] data-[state=open]:animate-[sheet-up_var(--duration-sheet)_var(--ease-mist)] data-[state=closed]:animate-[sheet-down_var(--duration-menu)_var(--ease-steep)]",
  /** Navigation: full height from the end edge. */
  end: "inset-y-0 end-0 h-dvh w-[min(100vw,26rem)] data-[state=open]:animate-[sheet-in-end_var(--duration-sheet)_var(--ease-mist)] data-[state=closed]:animate-[sheet-out-end_var(--duration-menu)_var(--ease-steep)]",
} as const;

interface SheetProps {
  trigger?: ReactNode;
  title: ReactNode;
  /** Visually hide the title (still announced). */
  hideTitle?: boolean;
  description?: ReactNode;
  side?: keyof typeof sides;
  children: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Without a `trigger` (controlled, opened by an outside button): where focus returns on close. */
  returnFocusRef?: RefObject<HTMLElement | null>;
  className?: string;
}

/** Sheet (Radix Dialog). Focus-trapped, Esc closes, Lenis stops while open. */
export function Sheet({
  trigger,
  title,
  hideTitle,
  description,
  side = "bottom",
  children,
  open,
  onOpenChange,
  returnFocusRef,
  className,
}: SheetProps) {
  const t = useTranslations("ui");
  const [inner, setInner] = useState(false);
  const isOpen = open ?? inner;
  const setOpen = onOpenChange ?? setInner;
  useLenisLock(isOpen);

  return (
    <DialogPrimitive.Root open={isOpen} onOpenChange={setOpen}>
      {trigger && <DialogPrimitive.Trigger asChild>{trigger}</DialogPrimitive.Trigger>}
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className={overlayClasses} />
        <DialogPrimitive.Content
          className={cn("bg-mist shadow-float fixed z-50 flex flex-col overflow-y-auto p-6", sides[side], className)}
          data-lenis-prevent
          {...(returnFocusRef
            ? {
                onCloseAutoFocus: (e: Event) => {
                  e.preventDefault();
                  returnFocusRef.current?.focus();
                },
              }
            : {})}
          {...(description ? {} : { "aria-describedby": undefined })}
        >
          <div className="flex items-start justify-between gap-4">
            <DialogPrimitive.Title className={cn("text-h4", hideTitle && "sr-only")}>{title}</DialogPrimitive.Title>
            <DialogPrimitive.Close
              aria-label={t("close")}
              className="text-tea-shade hover:bg-wash ms-auto -me-2 -mt-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full"
            >
              <X aria-hidden className="size-5" strokeWidth={1.5} />
            </DialogPrimitive.Close>
          </div>
          {description && (
            <DialogPrimitive.Description className="text-cloud-slate mt-1">{description}</DialogPrimitive.Description>
          )}
          <div className="mt-4 flex-1">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export const SheetClose = DialogPrimitive.Close;
