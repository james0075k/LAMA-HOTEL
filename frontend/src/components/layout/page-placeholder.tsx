import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export type PageKey =
  | "home"
  | "rooms"
  | "roomDetail"
  | "teaLounge"
  | "dining"
  | "privateDiningEvents"
  | "experiences"
  | "experienceDetail"
  | "magicOfIlam"
  | "offers"
  | "giftVouchers"
  | "journal"
  | "journalPost"
  | "faq"
  | "about"
  | "contact"
  | "gettingHere"
  | "privacy"
  | "terms"
  | "cancellation"
  | "book"
  | "myBooking";

/** Phase 1 stand-in for every public page. Replaced section by section from Phase 4. */
export async function PagePlaceholder({ pageKey }: { pageKey: PageKey }) {
  const t = await getTranslations();
  return (
    <section className="mx-auto flex min-h-[60vh] max-w-3xl flex-col justify-center gap-4 px-6 py-24">
      <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">{t(`pages.${pageKey}`)}</h1>
      <p className="text-lg opacity-80">{t("placeholder.body")}</p>
      {pageKey !== "home" && (
        <Link href="/" className="text-tea w-fit underline underline-offset-4">
          {t("placeholder.backHome")}
        </Link>
      )}
    </section>
  );
}
