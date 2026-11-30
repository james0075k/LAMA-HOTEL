import { z } from "zod";
import { Role } from "../../generated/prisma/enums";
import { PERMISSIONS } from "../../lib/rbac";

/** Trim + lower-case FIRST, then validate (phones add trailing spaces and capitals). */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter an email like name@example.com").max(254));

/** Passphrase-friendly: length over complexity rules (NIST 800-63B). */
export const newPasswordSchema = z.string().min(12, "Use at least 12 characters.").max(200);

export const totpCodeSchema = z.string().regex(/^\d{6}$/, "Enter the 6-digit code from your authenticator app.");

export const loginBody = z
  .object({
    email: emailSchema,
    password: z.string().min(1).max(200),
    totp: totpCodeSchema.optional(),
  })
  .meta({ id: "LoginRequest" });

export const meSchema = z
  .object({
    id: z.string(),
    email: z.string(),
    name: z.string(),
    role: z.enum(Role),
    permissions: z.array(z.enum(PERMISSIONS)),
    twoFactorEnabled: z.boolean(),
  })
  .meta({ id: "Me" });
export type Me = z.infer<typeof meSchema>;

export const sessionResponse = z.object({ user: meSchema }).meta({ id: "SessionResponse" });

export const totpSetupResponse = z
  .object({
    /** otpauth:// URI — the admin UI renders it as a QR code. */
    otpauthUrl: z.string(),
    /** Same secret for manual entry. */
    secret: z.string(),
  })
  .meta({ id: "TotpSetup" });

export const totpEnableBody = z.object({ code: totpCodeSchema });
export const totpDisableBody = z.object({ password: z.string().min(1).max(200), code: totpCodeSchema });
export const changePasswordBody = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: newPasswordSchema,
});
