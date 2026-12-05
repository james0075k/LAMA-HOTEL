import { getTranslations } from "next-intl/server";
import { isNonPublicEnv, publicEnv } from "@/lib/env";

/** Thin strip shown on the Vercel preview and on staging so nobody mistakes them for the live site. */
export async function PreviewBanner() {
  if (!isNonPublicEnv(publicEnv.NEXT_PUBLIC_ENV)) return null;
  const t = await getTranslations("site");
  return (
    <div role="note" className="bg-shade text-on-band px-4 py-1.5 text-center text-xs tracking-wide">
      {t("previewBanner")} · {publicEnv.NEXT_PUBLIC_ENV} · {publicEnv.NEXT_PUBLIC_RELEASE.slice(0, 7)}
    </div>
  );
}
