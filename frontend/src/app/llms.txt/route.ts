import { llmsText } from "@/lib/seo/llms";

// Regenerated at most hourly (ISR); content edits reach it through the same cache tags as the pages.
export const revalidate = 3600;

export async function GET(): Promise<Response> {
  return new Response(await llmsText(false), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
