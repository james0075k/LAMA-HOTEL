import argon2 from "argon2";

export interface PasswordHasher {
  hash(plain: string): Promise<string>;
  verify(hash: string, plain: string): Promise<boolean>;
  /** Spend the same time as a real verify when the user doesn't exist (no user-enumeration by timing). */
  burn(plain: string): Promise<void>;
}

/** argon2id with OWASP parameters (memory cost configurable for tests). */
export function argon2Hasher(memoryCost: number): PasswordHasher {
  const options = { type: argon2.argon2id, memoryCost, timeCost: 2, parallelism: 1 } as const;
  let dummy: Promise<string> | undefined;
  return {
    hash: (plain) => argon2.hash(plain, options),
    verify: async (hash, plain) => {
      try {
        return await argon2.verify(hash, plain);
      } catch {
        return false;
      }
    },
    burn: async (plain) => {
      dummy ??= argon2.hash("timing-equaliser-not-a-password", options);
      await argon2.verify(await dummy, plain).catch(() => false);
    },
  };
}
