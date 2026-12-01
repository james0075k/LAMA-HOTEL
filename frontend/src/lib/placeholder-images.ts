/*
 * Until real photography is uploaded in /admin, cards fall back to the AI placeholder photos exported from Stitch
 * (clearly marked on /styleguide). Real images from the API always win.
 */
export interface Img {
  url: string;
  alt: string;
  width: number;
  height: number;
}

const PH = {
  terraces: { url: "/placeholder/terraces-mist.webp", width: 896, height: 1200 },
  tea: { url: "/placeholder/tea-pour.webp", width: 1024, height: 1024 },
  dining: { url: "/placeholder/dining-pavilion.webp", width: 1200, height: 896 },
  suite: { url: "/placeholder/suite-slate.webp", width: 1200, height: 896 },
} as const;

export type PlaceholderKind = keyof typeof PH;

export function placeholder(kind: PlaceholderKind, alt: string): Img {
  return { ...PH[kind], alt };
}

export function categoryPlaceholder(category: string): PlaceholderKind {
  if (category === "TEA" || category === "CHEESE") return "tea";
  if (category === "NATURE") return "terraces";
  return "terraces";
}

/** First real image or a placeholder of the given kind. */
export function firstImage(images: Img[], kind: PlaceholderKind, alt: string): Img {
  return images[0] ?? placeholder(kind, alt);
}
