/** Constant-time string compare (Edge runtime has no crypto.timingSafeEqual). */
function safeEqual(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

/**
 * True when the Authorization header carries the expected "user:pass".
 * `expected` undefined means basic auth is switched off.
 */
export function isAuthorized(header: string | null, expected: string | undefined): boolean {
  if (!expected) return true;
  if (!header?.startsWith("Basic ")) return false;
  let decoded: string;
  try {
    decoded = atob(header.slice(6).trim());
  } catch {
    return false;
  }
  return safeEqual(decoded, expected);
}
