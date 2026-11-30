import type { Role } from "../generated/prisma/enums";

/** Permission strings used by adminRoute(). One matrix, one place (ARCHITECTURE §7). */
export const PERMISSIONS = [
  "users:manage",
  "settings:manage",
  "audit:read",
  "rooms:manage",
  "experiences:manage",
  "content:manage",
  "reviews:manage",
  "media:manage",
  "inquiries:manage",
  "dining:manage",
  "subscribers:read",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const MATRIX: Record<Role, readonly Permission[]> = {
  OWNER: PERMISSIONS,
  MANAGER: [
    "settings:manage",
    "audit:read",
    "rooms:manage",
    "experiences:manage",
    "content:manage",
    "reviews:manage",
    "media:manage",
    "inquiries:manage",
    "dining:manage",
    "subscribers:read",
  ],
  FRONT_DESK: ["inquiries:manage", "dining:manage"],
  CONTENT_EDITOR: ["experiences:manage", "content:manage", "reviews:manage", "media:manage"],
};

export function can(role: Role, permission: Permission): boolean {
  return MATRIX[role].includes(permission);
}

export function permissionsOf(role: Role): Permission[] {
  return [...MATRIX[role]];
}
