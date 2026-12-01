"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
// zod/mini on the client: same validation, a fraction of the bundle (full zod stays server-side).
import * as z from "zod/mini";
import { SuccessIcon } from "@/components/icons/animated";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { fieldControlClasses, Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { browserApi } from "@/lib/api/client";
import { cn } from "@/lib/utils";
import { submitForm } from "./submit";

const MEALS = ["BREAKFAST", "LUNCH", "DINNER", "BBQ"] as const;
const mealKey = { BREAKFAST: "breakfast", LUNCH: "lunch", DINNER: "dinner", BBQ: "bbq" } as const;

/** Table request → POST /v1/dining/reservations. Meal hours / BBQ nights are checked by the API (settings). */
export function DiningForm() {
  const t = useTranslations("dining");
  const f = useTranslations("forms");
  const locale = useLocale() === "ne" ? "ne" : "en";
  const [done, setDone] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const schema = z.object({
    meal: z.enum(MEALS),
    date: z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/, f("required"))),
    time: z.string().check(z.regex(/^\d{2}:\d{2}$/, f("required"))),
    guests: z.coerce.number<string>().check(z.int(), z.gte(1, f("required")), z.lte(40)),
    name: z.string().check(z.trim(), z.minLength(2, f("required"))),
    phone: z.string().check(z.trim(), z.regex(/^\+?[0-9 ()-]{7,20}$/, f("invalidPhone"))),
    email: z.optional(z.union([z.literal(""), z.pipe(z.string().check(z.trim()), z.email(f("invalidEmail")))])),
    notes: z.optional(z.string().check(z.maxLength(1000))),
    website: z.optional(z.string()),
  });
  type Values = z.input<typeof schema>;
  const { register, handleSubmit, control, formState, setError } = useForm<Values, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { meal: "DINNER", time: "19:00", guests: "2" },
  });
  const e = formState.errors;

  const onSubmit = handleSubmit(async (v) => {
    setFormError(null);
    const { email, notes, ...rest } = v;
    const r = await submitForm(() =>
      browserApi().POST("/v1/dining/reservations", {
        body: { ...rest, locale, ...(email ? { email } : {}), ...(notes ? { notes } : {}) },
      }),
    );
    if (r.kind === "ok") setDone(true);
    else if (r.kind === "fields") {
      for (const [path, message] of Object.entries(r.fields)) setError(path as keyof Values, { message });
    } else setFormError(r.kind === "rateLimited" ? f("rateLimited") : f("failed"));
  });

  if (done) {
    return (
      <div role="status" className="rounded-card border-hairline bg-surface flex items-center gap-4 border p-6">
        <SuccessIcon size={32} className="text-terrace" />
        <p className="text-lead text-tea-shade">{t("success")}</p>
      </div>
    );
  }

  return (
    <form onSubmit={(ev) => void onSubmit(ev)} noValidate className="grid gap-5 sm:grid-cols-2">
      <Field label={f("meal")} className="sm:col-span-2">
        {(p) => (
          <Controller
            control={control}
            name="meal"
            render={({ field }) => (
              <Select
                {...p}
                value={field.value}
                onValueChange={field.onChange}
                options={MEALS.map((m) => ({ value: m, label: t(mealKey[m]) }))}
              />
            )}
          />
        )}
      </Field>
      <Field label={f("date")} required error={e.date?.message}>
        {(p) => <Input {...p} {...register("date")} type="date" />}
      </Field>
      <Field label={f("time")} required error={e.time?.message}>
        {(p) => <Input {...p} {...register("time")} type="time" step={900} />}
      </Field>
      <Field label={f("guests")} required error={e.guests?.message}>
        {(p) => <Input {...p} {...register("guests")} type="number" inputMode="numeric" min={1} max={40} />}
      </Field>
      <Field label={f("name")} required error={e.name?.message}>
        {(p) => <Input {...p} {...register("name")} autoComplete="name" />}
      </Field>
      <Field label={f("phone")} hint={f("phoneHint")} required error={e.phone?.message}>
        {(p) => <Input {...p} {...register("phone")} type="tel" autoComplete="tel" />}
      </Field>
      <Field label={f("email")} error={e.email?.message}>
        {(p) => <Input {...p} {...register("email")} type="email" autoComplete="email" />}
      </Field>
      <Field label={f("notes")} error={e.notes?.message} className="sm:col-span-2">
        {(p) => <textarea {...p} {...register("notes")} rows={3} className={cn(fieldControlClasses, "h-auto py-3")} />}
      </Field>
      <input {...register("website")} type="text" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      <div className="flex flex-col gap-3 sm:col-span-2">
        <Button type="submit" loading={formState.isSubmitting} className="w-fit">
          {formState.isSubmitting ? f("sending") : t("submit")}
        </Button>
        {formError && (
          <p role="alert" className="text-rhododendron text-sm">
            {formError}
          </p>
        )}
      </div>
    </form>
  );
}
