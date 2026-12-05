import { ArrowUpRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { Schemas } from "@/lib/api/server";
import { socialLinks } from "@/lib/contact";
import { cn } from "@/lib/utils";

/**
 * The hotel's social profiles from admin → Settings → Social. Labelled pills (Lucide has no brand logos, and
 * look-alike logos would be off-brand), each opening in a new tab. Nothing set → renders nothing.
 */
export async function SocialLinks({
  social,
  tone = "light",
  className,
}: {
  social: Schemas["PublicSettings"]["social"] | null | undefined;
  /** light = on mist (contact page) · dark = on deep tea (footer) */
  tone?: "light" | "dark";
  className?: string;
}) {
  const links = socialLinks(social);
  if (links.length === 0) return null;
  const t = await getTranslations("social");
  return (
    <ul className={cn("flex flex-wrap gap-2", className)}>
      {links.map(({ key, href }) => (
        <li key={key}>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer me"
            className={cn(
              "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-medium",
              "transition-colors duration-150 ease-(--ease-steep)",
              tone === "dark"
                ? "border-on-band/25 text-on-band hover:bg-on-band/10"
                : "border-hairline-strong text-tea-shade bg-surface hover:bg-wash",
            )}
          >
            {t(key)}
            <ArrowUpRight aria-hidden className="size-4" strokeWidth={1.5} />
            <span className="sr-only">{t("opensNewTab")}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
