import { api } from "@/lib/api/server";
import { ogCard, OG_ALT, OG_SIZE } from "@/lib/og";

// English text on the card for both languages: share cards can't load the Nepali font reliably.
export const alt = OG_ALT;
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await api.post(slug, "en");
  return ogCard({
    kicker: "Journal",
    title: post?.title ?? "Yolmo Hotel",
    ...(post ? { detail: post.excerpt.slice(0, 110) } : {}),
  });
}
