"use client";

import YARL from "yet-another-react-lightbox";
import "yet-another-react-lightbox/styles.css";
import type { GalleryImage } from "./gallery";

export default function GalleryLightbox({
  images,
  index,
  onClose,
}: {
  images: GalleryImage[];
  index: number;
  onClose: () => void;
}) {
  return (
    <YARL
      open
      index={index}
      close={onClose}
      slides={images.map((i) => ({ src: i.src, alt: i.alt, width: i.width, height: i.height }))}
      styles={{ container: { backgroundColor: "var(--color-scrim)", backdropFilter: "blur(12px)" } }}
      animation={{ fade: 250, swipe: 450 }}
      controller={{ closeOnBackdropClick: true }}
    />
  );
}
