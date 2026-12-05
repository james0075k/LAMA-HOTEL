import { Mail, MessageCircle, Phone, Smartphone } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import type { Schemas } from "@/lib/api/server";
import { mailtoHref, telHref, viberHref, whatsappHref } from "@/lib/contact";
import { cn } from "@/lib/utils";

/** WhatsApp first (how guests in Nepal and India reach hotels), then Viber, phones, email. Missing data → no link. */
export async function ContactLinks({
  hotel,
  message,
}: {
  hotel: Schemas["PublicSettings"]["hotel"] | null;
  message?: string;
}) {
  const t = await getTranslations("common");
  // Two numbers → each "Call" button names its number, so guests can tell them apart.
  const two = Boolean(telHref(hotel?.phone) && telHref(hotel?.phone2));
  const callLabel = (n: string | undefined) => (two && n ? `${t("call")} ${n}` : t("call"));
  const links = [
    { href: whatsappHref(hotel?.whatsapp, message), label: t("whatsapp"), icon: MessageCircle, primary: true },
    { href: viberHref(hotel?.whatsapp ?? hotel?.phone), label: t("viber"), icon: Smartphone, primary: false },
    { href: telHref(hotel?.phone), label: callLabel(hotel?.phone), icon: Phone, primary: false },
    { href: telHref(hotel?.phone2), label: callLabel(hotel?.phone2), icon: Phone, primary: false },
    { href: mailtoHref(hotel?.email), label: t("email"), icon: Mail, primary: false },
  ].filter((l): l is typeof l & { href: string } => Boolean(l.href));

  if (links.length === 0) {
    return <p className="text-cloud-slate">{t("todo")}</p>;
  }
  return (
    <ul className="flex flex-wrap gap-3">
      {links.map(({ href, label, icon: Icon, primary }) => (
        <li key={label}>
          <a
            href={href}
            {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            className={cn(buttonVariants({ variant: primary ? "primary" : "secondary" }))}
          >
            <Icon aria-hidden className="size-4" strokeWidth={1.5} />
            {label}
          </a>
        </li>
      ))}
    </ul>
  );
}
