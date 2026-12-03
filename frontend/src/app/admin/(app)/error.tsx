"use client";

import { LayoutDashboard, RotateCw } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Button, buttonVariants } from "@/components/ui/button";

/** Admin route error boundary: keeps the shell, offers retry and a way back to the dashboard. */
export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("errors");
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <section role="alert" className="flex max-w-xl flex-col gap-4 p-6">
      <h1 className="text-h3">{t("title")}</h1>
      <p className="text-cloud-slate">{t("adminBody")}</p>
      <div className="flex flex-wrap gap-3">
        <Button onClick={reset}>
          <RotateCw aria-hidden className="size-4" strokeWidth={1.5} />
          {t("retry")}
        </Button>
        <Link href="/admin" className={buttonVariants({ variant: "secondary" })}>
          <LayoutDashboard aria-hidden className="size-4" strokeWidth={1.5} />
          {t("backToDashboard")}
        </Link>
      </div>
      {error.digest && <p className="text-cloud-slate text-caption">#{error.digest}</p>}
    </section>
  );
}
