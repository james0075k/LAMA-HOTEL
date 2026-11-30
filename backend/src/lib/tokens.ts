import { SignJWT, jwtVerify } from "jose";
import { z } from "zod";
import { Role } from "../generated/prisma/enums";

export const ACCESS_TTL_SECONDS = 15 * 60;
export const REFRESH_TTL_SECONDS = 7 * 24 * 60 * 60;

const claimsSchema = z.object({ sub: z.string(), sid: z.string(), role: z.enum(Role) });
export type AccessClaims = z.infer<typeof claimsSchema>;

const key = (secret: string) => new TextEncoder().encode(secret);

export async function signAccessToken(claims: AccessClaims, secret: string, now = new Date()): Promise<string> {
  const iat = Math.floor(now.getTime() / 1000);
  return new SignJWT({ sid: claims.sid, role: claims.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(claims.sub)
    .setIssuedAt(iat)
    .setExpirationTime(iat + ACCESS_TTL_SECONDS)
    .setIssuer("yolmo-api")
    .setAudience("yolmo-admin")
    .sign(key(secret));
}

/** Returns claims or null (expired, tampered, wrong audience…). Never throws. */
export async function verifyAccessToken(token: string, secret: string, now = new Date()): Promise<AccessClaims | null> {
  try {
    const { payload } = await jwtVerify(token, key(secret), {
      algorithms: ["HS256"],
      issuer: "yolmo-api",
      audience: "yolmo-admin",
      currentDate: now, // same clock that signed it (injected in tests)
    });
    const parsed = claimsSchema.safeParse(payload);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
