import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BookMessages } from "@/components/booking/book-messages";
import { ManageBooking } from "@/components/booking/manage-booking";
import { PageHeader } from "@/components/sections/page-header";
import { api } from "@/lib/api/server";
import { whatsappHref } from "@/lib/contact";
import { asLocale } from "@/lib/locale";

type Params = Promise<{ locale: string; ref: string }>;
type Search = Promise<Record<string, string | string[] | undefined>>;

// Personal page behind a magic link: never indexed, never cached.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function MyBookingPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { locale: l, ref } = await params;
  const locale = asLocale(l);
  setRequestLocale(locale);
  const sp = await searchParams;
  const token = typeof sp.token === "string" ? sp.token : "";
  const t = await getTranslations("book.manage");
  const settings = await api.settings();
  const whatsapp = whatsappHref(settings?.hotel.whatsapp, ref);
  return (
    <>
      <PageHeader title={t("title", { ref })} intro={t("intro")} />
      <div className="container-site pb-24">
        <BookMessages>
          <ManageBooking bookingRef={ref} token={token} whatsapp={whatsapp} />
        </BookMessages>
      </div>
    </>
  );
}
