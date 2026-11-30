import "server-only";
import { parseServerEnv, type ServerEnv } from "./env";

let cached: ServerEnv | undefined;

/** Server-only env (read at runtime on the VPS / Vercel). Throws on invalid values. */
export function serverEnv(): ServerEnv {
  cached ??= parseServerEnv(process.env);
  return cached;
}
