import { Router } from "express";
import { z } from "zod";
import type { AppContext } from "../../lib/context";
import { publicRoute } from "../../lib/http";
import { PUBLIC_TTL } from "../../lib/module";

/*
 * Everything the public site can index, with last-modified dates: feeds sitemap.xml and /llms.txt.
 * Only active rooms/experiences and posts already published.
 */

const entry = z.object({ slug: z.string(), updatedAt: z.date() });
const sitemapSchema = z
  .object({
    rooms: z.array(entry),
    experiences: z.array(entry),
    posts: z.array(entry.extend({ publishedAt: z.date() })),
    content: z.array(z.object({ page: z.string(), updatedAt: z.date() })),
  })
  .meta({ id: "SitemapIndex" });

export function sitemapRoutes(ctx: AppContext): Router {
  const router = Router();
  const { prisma } = ctx;
  publicRoute(
    router,
    {
      method: "get",
      path: "/sitemap",
      tag: "SEO",
      summary: "Indexable rooms, experiences, published posts and content pages with last-modified dates.",
      response: sitemapSchema,
    },
    () =>
      ctx.cache.wrap("sitemap", PUBLIC_TTL, ["rooms", "experiences", "posts", "content"], async () => {
        const now = ctx.now();
        const [rooms, experiences, posts, content] = await Promise.all([
          prisma.roomType.findMany({
            where: { isActive: true },
            select: { slug: true, updatedAt: true },
            orderBy: { sortOrder: "asc" },
          }),
          prisma.experience.findMany({
            where: { isActive: true },
            select: { slug: true, updatedAt: true },
            orderBy: { sortOrder: "asc" },
          }),
          prisma.post.findMany({
            where: { publishedAt: { lte: now } },
            select: { slug: true, updatedAt: true, publishedAt: true },
            orderBy: { publishedAt: "desc" },
          }),
          prisma.contentBlock.groupBy({ by: ["page"], _max: { updatedAt: true } }),
        ]);
        return {
          rooms,
          experiences,
          posts: posts.flatMap((p) =>
            p.publishedAt ? [{ slug: p.slug, updatedAt: p.updatedAt, publishedAt: p.publishedAt }] : [],
          ),
          content: content.flatMap((c) => (c._max.updatedAt ? [{ page: c.page, updatedAt: c._max.updatedAt }] : [])),
        };
      }),
  );
  return router;
}
