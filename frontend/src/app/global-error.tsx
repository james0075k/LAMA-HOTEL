"use client";

import { useEffect, useState } from "react";
import { type ErrorLocale, GlobalErrorContent, localeFromPath } from "@/components/layout/global-error-content";

/** Catches errors thrown by the root layouts themselves ([locale] and admin), which route error.tsx files cannot. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const [locale, setLocale] = useState<ErrorLocale>("en");
  useEffect(() => {
    console.error(error);
    setLocale(localeFromPath(window.location.pathname));
  }, [error]);
  return (
    <html lang={locale}>
      <body>
        <GlobalErrorContent
          locale={locale}
          digest={error.digest}
          onRetry={reset}
          whatsappNumber={process.env.NEXT_PUBLIC_WHATSAPP_NUMBER}
        />
      </body>
    </html>
  );
}
