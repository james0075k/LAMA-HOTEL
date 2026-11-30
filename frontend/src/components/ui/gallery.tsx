"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useState } from "react";
import { useLenisLock } from "@/hooks/use-lenis-lock";
import { cn } from "@/lib/utils";

// Lightbox code + CSS load only when someone opens a photo.
const Lightbox = dynamic(() => import("./gallery-lightbox"), { ssr: false });

export interface GalleryImage {
  src: string;
  alt: string;
  width: number;
  height: number;
}

/** Photo grid → full-screen lightbox (swipe, keyboard, zoom-free). First image is large. */
export function Gallery({
  images,
  openLabel,
  className,
}: {
  images: GalleryImage[];
  /** e.g. (n) => `Open photo ${n} of 6` */
  openLabel: (n: number, total: number) => string;
  className?: string;
}) {
  const [index, setIndex] = useState(-1);
  useLenisLock(index >= 0);

  return (
    <>
      <ul className={cn("grid grid-cols-2 gap-3 md:grid-cols-4", className)}>
        {images.map((img, i) => (
          <li key={img.src} className={cn(i === 0 && "col-span-2 row-span-2")}>
            <button
              type="button"
              onClick={() => {
                setIndex(i);
              }}
              aria-label={`${openLabel(i + 1, images.length)}: ${img.alt}`}
              className={cn(
                "group relative block w-full overflow-hidden",
                i === 0 ? "rounded-glass aspect-square" : "rounded-card aspect-[4/3]",
              )}
            >
              <Image
                src={img.src}
                alt=""
                fill
                sizes={i === 0 ? "(min-width: 768px) 50vw, 100vw" : "(min-width: 768px) 25vw, 50vw"}
                className="object-cover transition-transform duration-[900ms] ease-(--ease-mist) group-hover:scale-[1.03]"
              />
            </button>
          </li>
        ))}
      </ul>
      {index >= 0 && (
        <Lightbox
          images={images}
          index={index}
          onClose={() => {
            setIndex(-1);
          }}
        />
      )}
    </>
  );
}
