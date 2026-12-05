"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import Image from "next/image";
import { useState } from "react";
import { useLenisLock } from "@/hooks/use-lenis-lock";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import type { Img } from "@/lib/placeholder-images";
import { cn } from "@/lib/utils";

interface Labels {
  gallery: string;
  /** Template with {n} and {total}. */
  open: string;
  close: string;
  prev: string;
  next: string;
}

/**
 * Room photos. The tapped thumbnail grows into the full-screen view (Motion layoutId shared element);
 * Radix Dialog gives focus trap, Esc and focus return. Reduced motion: instant open/close.
 */
export function RoomGallery({ images, labels }: { images: Img[]; labels: Labels }) {
  const [open, setOpen] = useState<number | null>(null);
  const reduce = usePrefersReducedMotion();
  useLenisLock(open !== null);
  const current = open === null ? null : images[open];
  const step = (d: number) => {
    setOpen((i) => (i === null ? i : (i + d + images.length) % images.length));
  };

  return (
    <section aria-label={labels.gallery}>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {images.map((img, i) => (
          <li key={img.url} className={cn(i === 0 && "col-span-2 row-span-2")}>
            <button
              type="button"
              onClick={() => {
                setOpen(i);
              }}
              aria-label={`${labels.open.replace("{n}", String(i + 1)).replace("{total}", String(images.length))}: ${img.alt}`}
              className={cn(
                "group relative block w-full overflow-hidden",
                i === 0 ? "rounded-glass aspect-square" : "rounded-card aspect-[4/3]",
              )}
            >
              <m.div layoutId={reduce ? undefined : `room-photo-${String(i)}`} className="absolute inset-0">
                <Image
                  src={img.url}
                  alt=""
                  fill
                  priority={i === 0}
                  fetchPriority={i === 0 ? "high" : "auto"}
                  sizes={i === 0 ? "(min-width: 768px) 50vw, 100vw" : "(min-width: 768px) 25vw, 50vw"}
                  className="object-cover transition-transform duration-[900ms] ease-(--ease-mist) group-hover:scale-[1.03]"
                />
              </m.div>
            </button>
          </li>
        ))}
      </ul>

      <DialogPrimitive.Root
        open={open !== null}
        onOpenChange={(o) => {
          if (!o) setOpen(null);
        }}
      >
        <AnimatePresence>
          {open !== null && current && (
            <DialogPrimitive.Portal forceMount>
              <DialogPrimitive.Overlay asChild forceMount>
                <m.div
                  className="bg-shade/90 fixed inset-0 z-50"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                />
              </DialogPrimitive.Overlay>
              <DialogPrimitive.Content
                forceMount
                aria-describedby={undefined}
                className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-12"
                onKeyDown={(e) => {
                  if (e.key === "ArrowRight") step(1);
                  if (e.key === "ArrowLeft") step(-1);
                }}
              >
                <DialogPrimitive.Title className="sr-only">{current.alt}</DialogPrimitive.Title>
                <m.div
                  layoutId={reduce ? undefined : `room-photo-${String(open)}`}
                  className="relative aspect-[3/2] max-h-[80dvh] w-full max-w-6xl overflow-hidden rounded-[var(--radius-glass)]"
                >
                  <Image src={current.url} alt={current.alt} fill sizes="100vw" className="object-cover" />
                </m.div>
                <p className="text-on-band absolute inset-x-0 bottom-4 text-center text-sm">
                  {current.alt} · {open + 1}/{images.length}
                </p>
                <DialogPrimitive.Close
                  aria-label={labels.close}
                  className="glass text-on-photo absolute end-4 top-4 inline-flex size-11 items-center justify-center rounded-full shadow-none [--glass-bg:var(--glass-dark-bg)]"
                >
                  <X aria-hidden className="size-5" />
                </DialogPrimitive.Close>
                {images.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label={labels.prev}
                      onClick={() => {
                        step(-1);
                      }}
                      className="glass text-on-photo absolute start-4 top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-full shadow-none [--glass-bg:var(--glass-dark-bg)]"
                    >
                      <ChevronLeft aria-hidden className="size-5" />
                    </button>
                    <button
                      type="button"
                      aria-label={labels.next}
                      onClick={() => {
                        step(1);
                      }}
                      className="glass text-on-photo absolute end-4 top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-full shadow-none [--glass-bg:var(--glass-dark-bg)]"
                    >
                      <ChevronRight aria-hidden className="size-5" />
                    </button>
                  </>
                )}
              </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
          )}
        </AnimatePresence>
      </DialogPrimitive.Root>
    </section>
  );
}
