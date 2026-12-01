"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
// zod/mini on the client: same validation, a fraction of the bundle (full zod stays server-side).
import * as z from "zod/mini";
import { SuccessIcon } from "@/components/icons/animated";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { browserApi } from "@/lib/api/client";
import { submitForm } from "./submit";

export function NewsletterForm({ onDark = false }: { onDark?: boolean }) {
  const t = useTranslations("newsletter");
  const f = useTranslations("forms");
  const locale = useLocale() === "ne" ? "ne" : "en";
  const [done, setDone] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const schema = z.object({
    email: z.pipe(z.string().check(z.trim()), z.email(f("invalidEmail"))),
    website: z.optional(z.string()),
  });
  const { register, handleSubmit, formState, setError } = useForm({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const r = await submitForm(() => browserApi().POST("/v1/newsletter", { body: { ...values, locale } }));
    if (r.kind === "ok") setDone(true);
    else if (r.kind === "fields") setError("email", { message: f("invalidEmail") });
    else setFormError(r.kind === "rateLimited" ? f("rateLimited") : f("failed"));
  });

  if (done) {
    return (
      <p role="status" className="flex items-center gap-3 font-medium">
        <SuccessIcon size={24} className={onDark ? "text-first-flush" : "text-terrace"} />
        {t("success")}
      </p>
    );
  }

  return (
    <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-3 sm:flex-row sm:items-start">
      <Field label={t("email")} error={formState.errors.email?.message} className="flex-1 [&_label]:sr-only">
        {(p) => <Input {...p} {...register("email")} type="email" autoComplete="email" placeholder={t("email")} />}
      </Field>
      {/* Honeypot: hidden from people and assistive tech; bots fill it in. */}
      <input {...register("website")} type="text" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      <Button type="submit" loading={formState.isSubmitting} className="h-12 shrink-0">
        {formState.isSubmitting ? f("sending") : t("submit")}
      </Button>
      {formError && (
        <p role="alert" className="text-sm sm:basis-full">
          {formError}
        </p>
      )}
    </form>
  );
}
