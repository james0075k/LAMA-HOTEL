"use client";

import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { LoadWhenNear } from "./load-when-near";

// The forms' code (React Hook Form, Zod, Radix Select) is fetched only when the form is near the viewport.
// Phase 7 performance pass: /dining and /private-dining-events carried ~250 KB first-load JS vs ~130 KB elsewhere.
const DiningForm = dynamic(() => import("./dining-form").then((m) => m.DiningForm), { ssr: false });
const EnquiryForm = dynamic(() => import("./enquiry-form").then((m) => m.EnquiryForm), { ssr: false });

// Reserved heights = rendered form heights measured at 360 / 768 / 1024 / 1440 px (EN). Re-measure if fields change.
export function LazyDiningForm() {
  const t = useTranslations("common");
  return (
    <LoadWhenNear
      label={t("loading")}
      reserveClassName="min-h-[881px] md:min-h-[599px] lg:min-h-[639px] xl:min-h-[619px]"
    >
      <DiningForm />
    </LoadWhenNear>
  );
}

export function LazyEnquiryForm() {
  const t = useTranslations("common");
  return (
    <LoadWhenNear label={t("loading")} reserveClassName="min-h-[838px] md:min-h-[650px]">
      <EnquiryForm />
    </LoadWhenNear>
  );
}
