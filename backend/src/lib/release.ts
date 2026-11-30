declare const __RELEASE_SHA__: string | undefined;

const baked = typeof __RELEASE_SHA__ === "string" ? __RELEASE_SHA__ : "dev";

/** Git SHA baked in by tsup at build time; falls back to the RELEASE_SHA env var in dev. */
export const RELEASE_SHA: string = baked !== "dev" ? baked : (process.env.RELEASE_SHA ?? "dev");
