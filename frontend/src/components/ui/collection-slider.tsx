"use client";

import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { IconButton } from "./icon-button";
import { MediaCard, type MediaCardProps } from "./media-card";

interface CollectionSliderProps {
  items: (Omit<MediaCardProps, "className" | "priority"> & { id: string })[];
  /** Accessible name, e.g. "Yolmo collections" */
  label: string;
  /** Translated strings */
  /** `slide` is a template with {n} and {total}, e.g. "{n} of {total}" (plain strings cross the server/client boundary). */
  labels: { previous: string; next: string; slide: string };
  className?: string;
}

/**
 * Collections slider (Embla): drag with momentum, snap, previous/next buttons, focus follows Tab, progress bar.
 * Active card full size, others settle to 0.94. Slides are labelled "2 of 3".
 */
export function CollectionSlider({ items, label, labels, className }: CollectionSliderProps) {
  const [viewportRef, embla] = useEmblaCarousel({ align: "start", containScroll: "trimSnaps", dragFree: false });
  const [selected, setSelected] = useState(0);
  const [progress, setProgress] = useState(0);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(items.length > 1);

  const sync = useCallback(() => {
    if (!embla) return;
    setSelected(embla.selectedScrollSnap());
    setProgress(Math.max(0, Math.min(1, embla.scrollProgress())));
    setCanPrev(embla.canScrollPrev());
    setCanNext(embla.canScrollNext());
  }, [embla]);

  useEffect(() => {
    if (!embla) return;
    sync();
    embla.on("select", sync).on("scroll", sync).on("reInit", sync);
    return () => {
      embla.off("select", sync).off("scroll", sync).off("reInit", sync);
    };
  }, [embla, sync]);

  // Keyboard: when focus lands inside an off-screen slide (Tab), bring that slide into view.
  useEffect(() => {
    if (!embla) return;
    const root = embla.rootNode();
    const onFocusIn = (e: FocusEvent) => {
      const slide = (e.target as HTMLElement).closest<HTMLElement>("[data-index]");
      if (slide?.dataset.index) embla.scrollTo(Number(slide.dataset.index));
    };
    root.addEventListener("focusin", onFocusIn);
    return () => {
      root.removeEventListener("focusin", onFocusIn);
    };
  }, [embla]);

  return (
    <section aria-roledescription="carousel" aria-label={label} className={cn("relative", className)}>
      {/* WAI carousel pattern: Previous/Next buttons; tabbing into a card scrolls its slide into view. */}
      <div ref={viewportRef} className="overflow-hidden" data-lenis-prevent>
        <ul className="-ms-4 flex touch-pan-y">
          {items.map((item, i) => (
            <li
              key={item.id}
              aria-roledescription="slide"
              aria-label={labels.slide.replace("{n}", String(i + 1)).replace("{total}", String(items.length))}
              data-index={i}
              className="min-w-0 shrink-0 grow-0 basis-[85%] ps-4 sm:basis-[60%] lg:basis-[40%]"
            >
              <MediaCard
                {...item}
                className={cn(
                  "transition-transform duration-450 ease-(--ease-mist)",
                  i === selected ? "scale-100" : "scale-[0.94]",
                )}
              />
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-6 flex items-center gap-4">
        <div className="bg-hairline h-0.5 flex-1 overflow-hidden rounded-full" aria-hidden>
          <div
            className="bg-tea-shade h-full origin-left rounded-full"
            style={{ transform: `scaleX(${String(Math.max(progress, 1 / Math.max(items.length, 1)))})` }}
          />
        </div>
        <IconButton
          label={labels.previous}
          icon={ChevronLeft}
          disabled={!canPrev}
          onClick={() => embla?.scrollPrev()}
        />
        <IconButton label={labels.next} icon={ChevronRight} disabled={!canNext} onClick={() => embla?.scrollNext()} />
      </div>
    </section>
  );
}
