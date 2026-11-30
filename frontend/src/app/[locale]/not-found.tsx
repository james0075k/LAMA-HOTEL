import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

// TODO(Phase 4): designed 404 with search + WhatsApp contact (CICD_TESTING §3).
export default async function NotFound() {
  const t = await getTranslations("notFound");
  return (
    <main id="main">
      <section className="mx-auto flex min-h-[60vh] max-w-3xl flex-col justify-center gap-4 px-6 py-24">
        <h1 className="text-4xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-lg opacity-80">{t("body")}</p>
        <Link href="/" className="text-tea w-fit underline underline-offset-4">
          {t("backHome")}
        </Link>
      </section>
    </main>
  );
}
