import { Mail, MapPin, Phone } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/lib/locale";
import { primaryNav, secondaryNav } from "./nav-items";

/** Footer on deep tea. Contact facts come from OPEN_QUESTIONS; until answered they show [[TODO]] markers. */
export async function Footer({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "footer" });
  const nav = await getTranslations({ locale, namespace: "nav" });
  const year = new Date().getFullYear();
  const link = "text-mist/80 hover:text-mist inline-flex min-h-10 items-center underline-offset-4 hover:underline";

  return (
    <footer className="bg-tea-shade text-mist">
      <div className="container-site grid gap-12 py-16 md:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-4">
          <p className="font-display text-h3 text-mist">Yolmo</p>
          <p className="text-mist/80 measure">{t("blurb")}</p>
        </div>

        <nav aria-label={t("stay")}>
          <h2 className="text-mist font-sans text-sm font-semibold">{t("stay")}</h2>
          <ul className="mt-3">
            {primaryNav.map((i) => (
              <li key={i.key}>
                <Link href={i.href} className={link}>
                  {nav(i.key)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label={t("more")}>
          <h2 className="text-mist font-sans text-sm font-semibold">{t("more")}</h2>
          <ul className="mt-3">
            {secondaryNav.map((i) => (
              <li key={i.key}>
                <Link href={i.href} className={link}>
                  {nav(i.key)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <address className="flex flex-col gap-3 not-italic">
          <h2 className="text-mist font-sans text-sm font-semibold">{t("contact")}</h2>
          <p className="text-mist/80 flex gap-2">
            <MapPin aria-hidden className="mt-1 size-4 shrink-0" strokeWidth={1.5} />
            {t("address")}
          </p>
          <p className="text-mist/80 flex gap-2">
            <Phone aria-hidden className="mt-1 size-4 shrink-0" strokeWidth={1.5} />
            {t("phone")}
          </p>
          <p className="text-mist/80 flex gap-2">
            <Mail aria-hidden className="mt-1 size-4 shrink-0" strokeWidth={1.5} />
            {t("email")}
          </p>
        </address>
      </div>

      <div className="border-mist/15 border-t">
        <div className="container-site text-mist/70 flex flex-col gap-2 py-6 text-sm md:flex-row md:justify-between">
          <p>{t("copyright", { year })}</p>
          <ul className="flex flex-wrap gap-x-5">
            <li>
              <Link href="/legal/privacy" className={link}>
                {nav("privacy")}
              </Link>
            </li>
            <li>
              <Link href="/legal/terms" className={link}>
                {nav("terms")}
              </Link>
            </li>
            <li>
              <Link href="/legal/cancellation" className={link}>
                {nav("cancellation")}
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
