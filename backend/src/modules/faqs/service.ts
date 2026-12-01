import type { z } from "zod";
import type { Faq } from "../../generated/prisma/client";
import { audit, type Actor } from "../../lib/audit";
import type { AppContext } from "../../lib/context";
import { notFound } from "../../lib/errors";
import { pick, readLocalized, type Locale } from "../../lib/i18n";
import { invalidate, PUBLIC_TTL } from "../../lib/module";
import { faqsRepo } from "./repo";
import type { faqBody, faqUpdateBody } from "./schema";

const TAGS = ["faqs"];
const toAdmin = (f: Faq) => ({
  id: f.id,
  question: readLocalized(f.question),
  answer: readLocalized(f.answer),
  category: f.category,
  sortOrder: f.sortOrder,
  published: f.published,
  updatedAt: f.updatedAt,
});

export function faqsService(ctx: AppContext) {
  const { prisma } = ctx;
  async function existing(id: string) {
    const f = await faqsRepo.find(prisma, id);
    if (!f) throw notFound("Question");
    return f;
  }
  return {
    publicList: (locale: Locale, category?: string) =>
      ctx.cache.wrap(`faqs:${category ?? "all"}:${locale}`, PUBLIC_TTL, TAGS, async () => ({
        // Questions whose answer is still a placeholder ([[TODO]]) stay in admin only — guests see real answers.
        data: (await faqsRepo.published(prisma, category))
          .map((f) => ({
            id: f.id,
            question: pick(f.question, locale),
            answer: pick(f.answer, locale),
            category: f.category,
          }))
          .filter((f) => !f.answer.includes("[[TODO")),
      })),
    adminList: async () => ({ data: (await faqsRepo.all(prisma)).map(toAdmin) }),

    async create(actor: Actor, input: z.output<typeof faqBody>) {
      const f = await prisma.$transaction(async (tx) => {
        const row = await faqsRepo.create(tx, input);
        await audit(tx, actor, { action: "create", entity: "Faq", entityId: row.id, after: row });
        return row;
      });
      await invalidate(ctx, TAGS);
      return toAdmin(f);
    },
    async update(actor: Actor, id: string, input: z.output<typeof faqUpdateBody>) {
      const before = await existing(id);
      const f = await prisma.$transaction(async (tx) => {
        const row = await faqsRepo.update(tx, id, input);
        await audit(tx, actor, { action: "update", entity: "Faq", entityId: id, before, after: row });
        return row;
      });
      await invalidate(ctx, TAGS);
      return toAdmin(f);
    },
    async remove(actor: Actor, id: string) {
      const before = await existing(id);
      await prisma.$transaction(async (tx) => {
        await faqsRepo.remove(tx, id);
        await audit(tx, actor, { action: "delete", entity: "Faq", entityId: id, before });
      });
      await invalidate(ctx, TAGS);
    },
  };
}
