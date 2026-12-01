"use client";

import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Route skeleton. A client component on purpose: loading.tsx gets no route params, so a server version would have to
 * read request headers for the locale — which forces dynamic rendering and breaks ISR.
 */
export function PageSkeleton() {
  const t = useTranslations("common");
  return (
    <div aria-busy="true" className="container-site flex flex-col gap-6 pt-16 pb-(--section-y)">
      <span className="sr-only">{t("loading")}</span>
      <Skeleton className="h-12 w-2/3 max-w-xl" />
      <Skeleton className="h-6 w-full max-w-2xl" />
      <div className="mt-6 grid gap-6 md:grid-cols-3">
        <Skeleton className="aspect-[3/2]" />
        <Skeleton className="aspect-[3/2]" />
        <Skeleton className="aspect-[3/2]" />
      </div>
    </div>
  );
}
