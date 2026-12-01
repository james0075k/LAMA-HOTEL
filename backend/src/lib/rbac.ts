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
  /** Phase 6 — operations (yolmo-admin-dashboard role table). */
  "bookings:manage",
  "bookings:refund",
  "rates:manage",
  "offers:manage",
  "guests:read",
  "reports:read",
  /** Today's arrivals/departures/in-house only (front desk dashboard). */
  "reports:today",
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
    "bookings:manage",
    "bookings:refund",
    "rates:manage",
    "offers:manage",
    "guests:read",
    "reports:read",
    "reports:today",
  ],
  FRONT_DESK: ["inquiries:manage", "dining:manage", "bookings:manage", "guests:read", "reports:today"],
  CONTENT_EDITOR: ["experiences:manage", "content:manage", "reviews:manage", "media:manage"],
};

export function can(role: Role, permission: Permission): boolean {
  return MATRIX[role].includes(permission);
}

export function permissionsOf(role: Role): Permission[] {
  return [...MATRIX[role]];
}
