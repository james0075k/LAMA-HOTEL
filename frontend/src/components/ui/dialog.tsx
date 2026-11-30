"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { useLenisLock } from "@/hooks/use-lenis-lock";
import { cn } from "@/lib/utils";

const overlayClasses =
  "fixed inset-0 z-50 bg-scrim data-[state=open]:animate-[fade-in_var(--duration-menu)_var(--ease-mist)] data-[state=closed]:animate-[fade-out_var(--duration-menu)_var(--ease-steep)]";

interface DialogProps {
  trigger?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

/** Centred modal: focus trap, Esc to close, returns focus to the trigger (Radix). Stops Lenis while open. */
export function Dialog({ trigger, title, description, children, footer, open, onOpenChange, className }: DialogProps) {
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
          className={cn(
            "rounded-card bg-surface shadow-float fixed top-1/2 left-1/2 z-50 w-[min(92vw,34rem)] -translate-x-1/2 -translate-y-1/2 p-6 sm:p-8",
            "max-h-[88dvh] overflow-y-auto",
            "data-[state=closed]:animate-[mist-out_var(--duration-menu)_var(--ease-steep)] data-[state=open]:animate-[mist-in_var(--duration-sheet)_var(--ease-mist)]",
            className,
          )}
          data-lenis-prevent
          {...(description ? {} : { "aria-describedby": undefined })}
        >
          <DialogPrimitive.Title className="text-h3 pe-10">{title}</DialogPrimitive.Title>
          {description && (
            <DialogPrimitive.Description className="text-cloud-slate mt-2">{description}</DialogPrimitive.Description>
          )}
          {children && <div className="mt-6">{children}</div>}
          {footer && <div className="mt-8 flex flex-wrap justify-end gap-3">{footer}</div>}
          <DialogPrimitive.Close
            aria-label={t("close")}
            className="text-tea-shade hover:bg-wash absolute end-3 top-3 inline-flex size-11 items-center justify-center rounded-full"
          >
            <X aria-hidden className="size-5" strokeWidth={1.5} />
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export { overlayClasses };
