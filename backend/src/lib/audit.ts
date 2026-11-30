import type { Prisma } from "../generated/prisma/client";
import type { Db } from "./context";

export interface Actor {
  id: string;
  role: string;
  ip?: string | undefined;
}

/** Fields never written into the audit trail. */
const SECRET_FIELDS = new Set(["passwordHash", "twoFactorSecret", "tokenHash", "password"]);

function scrub(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(scrub);
  if (value && typeof value === "object" && !(value instanceof Date)) {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([k]) => !SECRET_FIELDS.has(k))
        .map(([k, v]) => [k, scrub(v)]),
    );
  }
  return value;
}

/** Every admin mutation writes one AuditLog row (ARCHITECTURE §7). Pass the tx client to keep it atomic. */
export async function audit(
  db: Db,
  actor: Actor,
  entry: { action: string; entity: string; entityId: string; before?: unknown; after?: unknown },
): Promise<void> {
  await db.auditLog.create({
    data: {
      userId: actor.id,
      action: entry.action,
      entity: entry.entity,
      entityId: entry.entityId,
      ip: actor.ip ?? null,
      diff: JSON.parse(
        JSON.stringify({ before: scrub(entry.before) ?? null, after: scrub(entry.after) ?? null }),
      ) as Prisma.InputJsonValue,
    },
  });
}
