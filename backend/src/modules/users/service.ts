import type { z } from "zod";
import { audit, type Actor } from "../../lib/audit";
import type { AppContext } from "../../lib/context";
import { AppError, ErrorCode, conflict, isUniqueViolation, notFound } from "../../lib/errors";
import { usersRepo } from "./repo";
import type { createStaffBody, updateStaffBody } from "./schema";

export function usersService(ctx: AppContext) {
  const { prisma } = ctx;
  return {
    list: () => usersRepo.list(prisma),

    async create(actor: Actor, input: z.output<typeof createStaffBody>) {
      const passwordHash = await ctx.hasher.hash(input.password);
      try {
        return await prisma.$transaction(async (tx) => {
          const user = await usersRepo.create(tx, {
            email: input.email,
            name: input.name,
            role: input.role,
            passwordHash,
          });
          await audit(tx, actor, { action: "create", entity: "User", entityId: user.id, after: user });
          return user;
        });
      } catch (err) {
        if (isUniqueViolation(err)) throw conflict("Someone already uses that email address.");
        throw err;
      }
    },

    async update(actor: Actor, id: string, input: z.output<typeof updateStaffBody>) {
      const before = await usersRepo.find(prisma, id);
      if (!before) throw notFound("Staff member");
      if (id === actor.id && (input.isActive === false || (input.role && input.role !== before.role))) {
        throw new AppError(ErrorCode.FORBIDDEN, 403, "You can't change your own role or switch yourself off.");
      }
      return prisma.$transaction(async (tx) => {
        const losesOwner =
          before.role === "OWNER" && (input.isActive === false || (input.role && input.role !== "OWNER"));
        if (losesOwner && (await usersRepo.countActiveOwners(tx)) <= 1) {
          throw conflict("The hotel needs at least one active owner account.");
        }
        const after = await usersRepo.update(tx, id, input);
        // Role change or switch-off takes effect now, not when the access token expires.
        if (input.isActive === false || (input.role && input.role !== before.role)) {
          await usersRepo.revokeSessions(tx, id, ctx.now());
        }
        await audit(tx, actor, { action: "update", entity: "User", entityId: id, before, after });
        return after;
      });
    },
  };
}
