import { api } from "@/lib/api/server";
import { ogCard, OG_ALT, OG_SIZE } from "@/lib/og";

// English text on the card for both languages: share cards can't load the Nepali font reliably.
export const alt = OG_ALT;
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const exp = await api.experience(slug, "en");
  return ogCard({
    kicker: "Experience",
    title: exp?.name ?? "Yolmo Hotel",
    ...(exp ? { detail: exp.summary.slice(0, 110) } : {}),
  });
}
