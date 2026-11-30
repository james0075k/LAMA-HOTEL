import { z } from "zod";
import { Role } from "../../generated/prisma/enums";
import { emailSchema, newPasswordSchema } from "../auth/schema";

export const staffSchema = z
  .object({
    id: z.string(),
    email: z.string(),
    name: z.string(),
    role: z.enum(Role),
    isActive: z.boolean(),
    twoFactorEnabled: z.boolean(),
    lastLoginAt: z.date().nullable(),
    createdAt: z.date(),
  })
  .meta({ id: "StaffUser" });

export const staffListSchema = z.object({ data: z.array(staffSchema) }).meta({ id: "StaffUserList" });

export const createStaffBody = z
  .object({
    email: emailSchema,
    name: z.string().trim().min(2).max(120),
    role: z.enum(Role),
    /** Temporary password; the person changes it after first sign-in. */
    password: newPasswordSchema,
  })
  .meta({ id: "CreateStaffUser" });

export const updateStaffBody = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    role: z.enum(Role).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((b) => Object.keys(b).length > 0, "Nothing to change.")
  .meta({ id: "UpdateStaffUser" });
