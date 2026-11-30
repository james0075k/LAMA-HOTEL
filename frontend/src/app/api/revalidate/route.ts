import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { serverEnv } from "@/lib/server-env";

// The backend POSTs here after an admin edit (REVALIDATE_TARGETS). Wired to real tags in Phase 3/6.
const bodySchema = z.object({
  secret: z.string().min(1),
  tags: z
    .array(z.string().regex(/^[a-z0-9:_-]{1,64}$/))
    .min(1)
    .max(50),
});

function secretMatches(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  const expected = serverEnv().REVALIDATE_SECRET;
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!expected || !parsed.success || !secretMatches(parsed.data.secret, expected)) {
    return NextResponse.json({ error: { code: "UNAUTHENTICATED", message: "Not allowed." } }, { status: 401 });
  }
  for (const tag of parsed.data.tags) revalidateTag(tag);
  return NextResponse.json({ revalidated: parsed.data.tags });
}
