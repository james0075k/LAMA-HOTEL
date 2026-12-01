"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
// zod/mini on the client (same rules as the API, smaller bundle).
import * as z from "zod/mini";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { fieldControlClasses, Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Link, useRouter } from "@/i18n/navigation";
import { bookingApi, BookingApiError, goToPayment, type BookingView, type ProviderId } from "@/lib/booking/api";
import { useBookingCart } from "@/lib/booking/store";
import { formatNPR } from "@/lib/money";
import { cn } from "@/lib/utils";
import { BookingSummary } from "./booking-summary";
import { ErrorNotice, HoldCountdown, useBookLocale, useErrorMessage } from "./booking-ui";

const OPEN = new Set(["HOLD", "PENDING_PAYMENT"]);

/** Step 4: guest details + payment method → gateway. The hold countdown is always visible. */
export function StepDetails({
  bookingRef,
  token,
  whatsapp,
  onSearchAgain,
}: {
  bookingRef: string;
  token: string;
  whatsapp: string | null;
  onSearchAgain: () => void;
}) {
  const t = useTranslations("book.details");
  const locale = useBookLocale();
  const router = useRouter();
  const errorMessage = useErrorMessage();
  const [expired, setExpired] = useState(false);

  const booking = useQuery({
    queryKey: ["booking", bookingRef, token, locale],
    queryFn: () => bookingApi.get(bookingRef, token, locale),
  });
  const providers = useQuery({ queryKey: ["providers"], queryFn: () => bookingApi.providers(), staleTime: 5 * 60_000 });

  const v = booking.data;
  useEffect(() => {
    if (v?.status === "CONFIRMED" || v?.status === "NEEDS_ATTENTION") {
      router.replace(`/book/confirmation?ref=${v.ref}&token=${v.token}`);
    }
  }, [v, router]);

  if (booking.isPending) {
    return (
      <div aria-busy="true">
        <p className="sr-only">{t("loading")}</p>
        <Skeleton className="h-96" />
      </div>
    );
  }
  if (booking.isError || !v) {
    return <ErrorNotice whatsapp={whatsapp}>{errorMessage(booking.error)}</ErrorNotice>;
  }

  // Paid already: the effect above moves to the confirmation page.
  if (v.status === "CONFIRMED" || v.status === "NEEDS_ATTENTION") return null;
  const holdOver = expired || !OPEN.has(v.status) || !v.holdExpiresAt || Date.parse(v.holdExpiresAt) <= Date.now();

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_22rem] lg:items-start">
      <section aria-labelledby="details-title" className="flex flex-col gap-6">
        <h2 id="details-title" className="text-h3">
          {t("title")}
        </h2>
        {holdOver ? (
          <ErrorNotice
            whatsapp={whatsapp}
            action={
              <Button size="sm" onClick={onSearchAgain}>
                {t("searchAgain")}
              </Button>
            }
          >
            {t("holdExpired")}
          </ErrorNotice>
        ) : (
          <>
            {v.holdExpiresAt && (
              <HoldCountdown
                expiresAt={v.holdExpiresAt}
                onExpire={() => {
                  setExpired(true);
                }}
              />
            )}
            <DetailsForm
              v={v}
              providers={providers.data?.providers ?? null}
              whatsapp={whatsapp}
              errorMessage={errorMessage}
              onHoldExpired={() => {
                setExpired(true);
                void booking.refetch();
              }}
            />
          </>
        )}
      </section>
      <BookingSummary v={v} className="lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]" />
    </div>
  );
}

function DetailsForm({
  v,
  providers,
  whatsapp,
  errorMessage,
  onHoldExpired,
}: {
  v: BookingView;
  providers: ProviderId[] | null;
  whatsapp: string | null;
  errorMessage: (e: unknown) => string;
  onHoldExpired: () => void;
}) {
  const t = useTranslations("book.details");
  const f = useTranslations("forms");
  const locale = useBookLocale();
  const router = useRouter();
  const cart = useBookingCart();

  const schema = z.object({
    name: z.string().check(z.trim(), z.minLength(2, f("required"))),
    email: z.pipe(z.string().check(z.trim()), z.email(f("invalidEmail"))),
    phone: z.string().check(z.trim(), z.regex(/^\+?[0-9 ()-]{7,20}$/, f("invalidPhone"))),
    country: z.optional(z.string().check(z.maxLength(60))),
    notes: z.optional(z.string().check(z.maxLength(1000))),
    marketing: z.boolean(),
    provider: z.enum(["KHALTI", "ESEWA", "CARD"], t("payWith")),
    terms: z.literal(true, t("termsRequired")),
  });
  type Values = z.input<typeof schema>;
  const { register, handleSubmit, control, formState, setError, watch } = useForm<
    Values,
    unknown,
    z.output<typeof schema>
  >({
    resolver: zodResolver(schema),
    defaultValues: {
      name: cart.guest.name,
      email: cart.guest.email,
      phone: cart.guest.phone,
      country: cart.guest.country,
      notes: "",
      marketing: false,
      provider: providers?.[0] ?? "KHALTI",
      terms: false as unknown as true,
    },
  });
  const e = formState.errors;

  // Keep what the guest typed if they come back from the gateway (sessionStorage only).
  useEffect(() => {
    const sub = watch((values) => {
      cart.setGuest({
        name: values.name ?? "",
        email: values.email ?? "",
        phone: values.phone ?? "",
        country: values.country ?? "",
      });
    });
    return () => {
      sub.unsubscribe();
    };
  }, [watch, cart]);

  const pay = useMutation({
    mutationFn: (values: z.output<typeof schema>) => {
      // One key per payment attempt: double clicks reuse it; after a failed attempt a new one is used.
      const key = cart.payKeyFor(`${v.ref}#${String(v.payments.length)}`, values.provider);
      return bookingApi.checkout(
        v.ref,
        {
          token: v.token,
          provider: values.provider,
          guest: {
            name: values.name,
            email: values.email,
            phone: values.phone,
            ...(values.country ? { country: values.country } : {}),
          },
          ...(values.notes ? { notes: values.notes } : {}),
          marketingOptIn: values.marketing,
        },
        key,
      );
    },
    onSuccess: (r) => {
      if (r.kind === "confirmed") router.push(`/book/confirmation?ref=${v.ref}&token=${v.token}`);
      else goToPayment(r);
    },
    onError: (err) => {
      if (!(err instanceof BookingApiError)) return;
      if (err.failure.code === "HOLD_EXPIRED") onHoldExpired();
      for (const [path, message] of Object.entries(err.failure.fields)) {
        const field = path.replace(/^guest\./, "") as keyof Values;
        setError(field, { message });
      }
    },
  });

  const busy = pay.isPending || pay.isSuccess; // stays disabled while the browser leaves for the gateway
  const amount = formatNPR(v.totalPaisa, locale);

  if (providers?.length === 0 && v.totalPaisa > 0) {
    return <ErrorNotice whatsapp={whatsapp}>{t("noProviders")}</ErrorNotice>;
  }

  return (
    <form
      noValidate
      onSubmit={(ev) => {
        void handleSubmit((values) => {
          if (!busy) pay.mutate(values);
        })(ev);
      }}
      className="grid gap-5 sm:grid-cols-2"
    >
      <Field label={t("name")} required error={e.name?.message} className="sm:col-span-2">
        {(p) => <Input {...p} {...register("name")} autoComplete="name" />}
      </Field>
      <Field label={t("email")} hint={t("emailHint")} required error={e.email?.message}>
        {(p) => <Input {...p} {...register("email")} type="email" autoComplete="email" />}
      </Field>
      <Field label={t("phone")} hint={t("phoneHint")} required error={e.phone?.message}>
        {(p) => <Input {...p} {...register("phone")} type="tel" autoComplete="tel" />}
      </Field>
      <Field label={t("country")} error={e.country?.message}>
        {(p) => <Input {...p} {...register("country")} autoComplete="country-name" />}
      </Field>
      <Field label={t("notes")} hint={t("notesHint")} error={e.notes?.message} className="sm:col-span-2">
        {(p) => <textarea {...p} {...register("notes")} rows={3} className={cn(fieldControlClasses, "h-auto py-3")} />}
      </Field>

      {v.totalPaisa > 0 && (
        <fieldset className="flex flex-col gap-3 sm:col-span-2">
          <legend className="text-tea-shade mb-2 text-sm font-medium">{t("payWith")}</legend>
          <Controller
            control={control}
            name="provider"
            render={({ field }) => (
              <div className="grid gap-3 sm:grid-cols-3">
                {(providers ?? []).map((id) => (
                  <label
                    key={id}
                    className={cn(
                      "rounded-input border-hairline-strong bg-surface flex min-h-12 cursor-pointer items-center gap-3 border px-4 py-3 text-sm",
                      "has-[:checked]:border-tea-shade has-[:checked]:bg-wash has-[:focus-visible]:outline-first-flush has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2",
                    )}
                  >
                    <input
                      type="radio"
                      name={field.name}
                      value={id}
                      checked={field.value === id}
                      onChange={() => {
                        field.onChange(id);
                      }}
                      className="accent-tea-shade size-4"
                    />
                    {t(`providers.${id}`)}
                  </label>
                ))}
              </div>
            )}
          />
        </fieldset>
      )}

      <label className="flex items-start gap-3 text-sm sm:col-span-2">
        <input type="checkbox" {...register("marketing")} className="accent-tea-shade mt-0.5 size-5" />
        <span>{t("marketing")}</span>
      </label>
      <div className="flex flex-col gap-1 sm:col-span-2">
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            {...register("terms")}
            aria-invalid={e.terms ? true : undefined}
            aria-describedby={e.terms ? "terms-error" : undefined}
            className="accent-tea-shade mt-0.5 size-5"
          />
          <span>
            {t.rich("terms", {
              terms: (c) => (
                <Link href="/legal/terms" target="_blank" className="text-tea-shade underline underline-offset-4">
                  {c}
                </Link>
              ),
              cancellation: (c) => (
                <Link
                  href="/legal/cancellation"
                  target="_blank"
                  className="text-tea-shade underline underline-offset-4"
                >
                  {c}
                </Link>
              ),
            })}
          </span>
        </label>
        {e.terms && (
          <p id="terms-error" className="text-rhododendron ps-8 text-sm">
            {e.terms.message}
          </p>
        )}
      </div>

      {pay.isError && (
        <ErrorNotice whatsapp={whatsapp} className="sm:col-span-2">
          {errorMessage(pay.error)}
        </ErrorNotice>
      )}

      <div className="flex flex-col gap-3 sm:col-span-2">
        <p className="text-cloud-slate text-sm">{t("fullPayment")}</p>
        <Button type="submit" size="lg" loading={busy} disabled={busy} className="w-full sm:w-fit">
          {busy ? t("paying") : v.totalPaisa === 0 ? t("confirmFree") : t("pay", { amount })}
        </Button>
      </div>
    </form>
  );
}
