import { MessageCircle } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { whatsappHref } from "@/lib/contact";

/** Shown when the API couldn't be reached while rendering. Calm, with a human fallback. */
export async function DataUnavailable({ whatsapp }: { whatsapp?: string | null | undefined }) {
  const t = await getTranslations("common");
  const href = whatsappHref(whatsapp ?? process.env.NEXT_PUBLIC_WHATSAPP_NUMBER);
  return (
    <div role="status" className="rounded-card border-hairline bg-surface flex flex-col gap-2 border p-6">
      <p className="text-tea-shade font-medium">{t("unavailableTitle")}</p>
      <p className="text-cloud-slate">{t("unavailableBody")}</p>
      {href && (
        <a
          href={href}
          className="text-tea-shade inline-flex w-fit items-center gap-2 font-medium underline underline-offset-4"
        >
          <MessageCircle aria-hidden className="size-4" strokeWidth={1.5} />
          {t("whatsapp")}
        </a>
      )}
    </div>
  );
}

/** Empty list: invites action instead of showing nothing. */
export function EmptyState({ children }: { children: string }) {
  return <p className="rounded-card border-hairline bg-surface text-cloud-slate border p-6">{children}</p>;
}
