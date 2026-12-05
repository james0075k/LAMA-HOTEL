import { Mail, MapPin, Phone } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { SocialLinks } from "@/components/sections/social-links";
import { Link } from "@/i18n/navigation";
import { api } from "@/lib/api/server";
import { mailtoHref, telHref } from "@/lib/contact";
import type { Locale } from "@/lib/locale";
import { primaryNav, secondaryNav } from "./nav-items";

/**
 * Footer on deep tea. Contact details and social links come from admin → Settings (cached, revalidated on save);
 * a detail that hasn't been filled in yet shows its [[TODO]] marker instead.
 */
export async function Footer({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "footer" });
  const nav = await getTranslations({ locale, namespace: "nav" });
  const settings = await api.settings();
  const hotel = settings?.hotel;
  const address = (locale === "ne" ? (hotel?.address.ne ?? hotel?.address.en) : hotel?.address.en) ?? "";
  const phones = [hotel?.phone, hotel?.phone2].flatMap((n) => {
    const href = telHref(n);
    return href && n ? [{ n, href }] : [];
  });
  const email = mailtoHref(hotel?.email);
  const year = new Date().getFullYear();
  const link = "text-on-band/80 hover:text-on-band inline-flex min-h-10 items-center underline-offset-4 hover:underline";

  return (
    <footer className="bg-band text-on-band">
      <div className="container-site grid gap-12 py-16 md:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-4">
          <p className="font-display text-h3 text-on-band">Yolmo</p>
          <p className="text-on-band/80 measure">{t("blurb")}</p>
        </div>

        <nav aria-label={t("stay")}>
          <h2 className="text-on-band font-sans text-sm font-semibold">{t("stay")}</h2>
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
          <h2 className="text-on-band font-sans text-sm font-semibold">{t("more")}</h2>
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
          <h2 className="text-on-band font-sans text-sm font-semibold">{t("contact")}</h2>
          <p className="text-on-band/80 flex gap-2">
            <MapPin aria-hidden className="mt-1 size-4 shrink-0" strokeWidth={1.5} />
            <span className="whitespace-pre-line">
              {address && !address.includes("[[TODO") ? address : t("address")}
            </span>
          </p>
          {phones.length > 0 ? (
            phones.map(({ n, href }) => (
              <a key={href} href={href} className={`${link} gap-2`}>
                <Phone aria-hidden className="size-4 shrink-0" strokeWidth={1.5} />
                {n}
              </a>
            ))
          ) : (
            <p className="text-on-band/80 flex gap-2">
              <Phone aria-hidden className="mt-1 size-4 shrink-0" strokeWidth={1.5} />
              {t("phone")}
            </p>
          )}
          {email && hotel ? (
            <a href={email} className={`${link} gap-2 break-all`}>
              <Mail aria-hidden className="size-4 shrink-0" strokeWidth={1.5} />
              {hotel.email}
            </a>
          ) : (
            <p className="text-on-band/80 flex gap-2">
              <Mail aria-hidden className="mt-1 size-4 shrink-0" strokeWidth={1.5} />
              {t("email")}
            </p>
          )}
          <SocialLinks social={settings?.social} tone="dark" className="mt-2" />
        </address>
      </div>

      <div className="border-on-band/15 border-t">
        <div className="container-site text-on-band/70 flex flex-col gap-2 py-6 text-sm md:flex-row md:justify-between">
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
