"use client";

import { MessageCircle, RotateCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { whatsappHref } from "@/lib/contact";

/** Route error boundary: say what happened, offer retry and a human (WhatsApp). Details go to the console/Sentry only. */
export default function SiteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("errors");
  const c = useTranslations("common");
  const wa = whatsappHref(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER);
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <section role="alert" className="container-site section-y measure flex flex-col gap-4">
      <h1 className="text-h2">{t("title")}</h1>
      <p className="text-lead text-cloud-slate">{t("body")}</p>
      <div className="flex flex-wrap gap-3">
        <Button onClick={reset}>
          <RotateCw aria-hidden className="size-4" strokeWidth={1.5} />
          {t("retry")}
        </Button>
        {wa && (
          <a href={wa} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "secondary" })}>
            <MessageCircle aria-hidden className="size-4" strokeWidth={1.5} />
            {c("whatsapp")}
          </a>
        )}
      </div>
      {error.digest && <p className="text-cloud-slate text-caption">#{error.digest}</p>}
    </section>
  );
}
