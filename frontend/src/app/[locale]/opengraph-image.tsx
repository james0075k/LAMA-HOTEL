import { ogCard, OG_ALT, OG_SIZE } from "@/lib/og";

// Default share card for every page that doesn't have its own.
export const alt = OG_ALT;
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return ogCard({ kicker: "Boutique hotel in the tea hills", title: "Wake up above the tea gardens of Ilam." });
}
