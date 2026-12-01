"use client";

import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { MenuIcon } from "@/components/icons/animated/css-icons";
import { cn } from "@/lib/utils";

const loadSheet = () => import("./mobile-nav-sheet");
const MobileNavSheet = dynamic(loadSheet, { ssr: false });

/**
 * Menu button for < 1024px. The button is server-rendered; the sheet (Radix Dialog) downloads on the first sign of
 * intent (hover, focus, touch) so it is ready by the time the click lands, and is never in the first-load bundle.
 */
export function MobileNav({ onPhoto }: { onPhoto: boolean }) {
  const t = useTranslations("nav");
  const [open, setOpen] = useState(false);
  const [wanted, setWanted] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const warm = () => {
    void loadSheet();
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={t("openMenu")}
        aria-haspopup="dialog"
        aria-expanded={open}
        onPointerEnter={warm}
        onPointerDown={warm}
        onFocus={warm}
        onClick={() => {
          setWanted(true);
          setOpen(true);
        }}
        className={cn(
          "inline-flex size-11 items-center justify-center rounded-full lg:hidden",
          onPhoto ? "text-on-photo hover:bg-white/10" : "text-tea-shade hover:bg-wash",
        )}
      >
        <MenuIcon active={open} size={24} />
      </button>
      {wanted && <MobileNavSheet open={open} onOpenChange={setOpen} returnFocusRef={buttonRef} />}
    </>
  );
}
