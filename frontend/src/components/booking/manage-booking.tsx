"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { bookingApi, BookingApiError } from "@/lib/booking/api";
import { formatNPR } from "@/lib/money";
import { BookingSummary } from "./booking-summary";
import { ErrorNotice, useBookLocale, useDateFormat, useErrorMessage } from "./booking-ui";
import { BookingQueryProvider } from "./query-provider";

export function ManageBooking(props: { bookingRef: string; token: string; whatsapp: string | null }) {
  return (
    <BookingQueryProvider>
      <Manage {...props} />
    </BookingQueryProvider>
  );
}

function Manage({ bookingRef, token, whatsapp }: { bookingRef: string; token: string; whatsapp: string | null }) {
  const t = useTranslations("book.manage");
  const locale = useBookLocale();
  const date = useDateFormat();
  const errorMessage = useErrorMessage();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const key = ["booking", bookingRef, token, locale, "manage"];

  const q = useQuery({ queryKey: key, queryFn: () => bookingApi.get(bookingRef, token, locale), retry: false });
  const cancel = useMutation({
    mutationFn: () => bookingApi.cancel(bookingRef, token),
    onSuccess: (v) => {
      qc.setQueryData(key, v);
      setOpen(false);
      toast.success(t("cancelled"));
    },
  });

  if (q.isPending) {
    return (
      <div aria-busy="true">
        <p className="sr-only">{t("loading")}</p>
        <Skeleton className="h-80" />
      </div>
    );
  }
  if (q.isError) {
    const notFound = q.error instanceof BookingApiError && q.error.failure.status === 404;
    return <ErrorNotice whatsapp={whatsapp}>{notFound ? t("invalidLink") : errorMessage(q.error)}</ErrorNotice>;
  }
  const v = q.data;
  const open_ = v.status === "HOLD" || v.status === "PENDING_PAYMENT";

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_22rem] lg:items-start">
      <section aria-labelledby="manage-status" className="flex flex-col gap-5">
        <p className="flex flex-wrap items-center gap-3">
          <span id="manage-status" className="text-cloud-slate text-sm">
            {t("statusLabel")}
          </span>
          <Badge tone={v.status === "CONFIRMED" ? "gold" : "neutral"}>{t(`status.${v.status}`)}</Badge>
        </p>
        <dl className="grid gap-3 sm:grid-cols-2">
          {v.guest && (
            <div>
              <dt className="text-cloud-slate text-sm">{t("guest")}</dt>
              <dd>
                {v.guest.name} · {v.guest.email}
              </dd>
            </div>
          )}
          {v.paidPaisa > 0 && (
            <div>
              <dt className="text-cloud-slate text-sm">{t("paid")}</dt>
              <dd className="tabular-nums">{formatNPR(v.paidPaisa, locale)}</dd>
            </div>
          )}
          {v.refundPaisa > 0 && (
            <div>
              <dt className="text-cloud-slate text-sm">{t("refund")}</dt>
              <dd className="tabular-nums">{formatNPR(v.refundPaisa, locale)}</dd>
            </div>
          )}
        </dl>
        {v.status === "CONFIRMED" && (
          <p className="text-sm">
            {v.cancellation.freeUntil && v.cancellation.refundable
              ? t("freeCancel", { date: date.dateTime(v.cancellation.freeUntil) })
              : t("nonRefundable")}
          </p>
        )}

        {v.cancellation.allowed ? (
          <Dialog
            open={open}
            onOpenChange={setOpen}
            trigger={
              <Button variant="secondary" className="w-fit">
                {open_ ? t("releaseHold") : t("cancel")}
              </Button>
            }
            title={t("cancelTitle")}
            description={
              v.cancellation.refundable
                ? t("cancelRefund", { amount: formatNPR(v.paidPaisa, locale) })
                : open_
                  ? undefined
                  : t("cancelNoRefund")
            }
            footer={
              <div className="flex flex-wrap justify-end gap-3">
                <Button
                  variant="ghost"
                  onClick={() => {
                    setOpen(false);
                  }}
                >
                  {t("keep")}
                </Button>
                <Button
                  variant="solid"
                  loading={cancel.isPending}
                  disabled={cancel.isPending}
                  onClick={() => {
                    cancel.mutate();
                  }}
                >
                  {t("cancelConfirm")}
                </Button>
              </div>
            }
          >
            {cancel.isError && <ErrorNotice whatsapp={whatsapp}>{errorMessage(cancel.error)}</ErrorNotice>}
          </Dialog>
        ) : (
          v.status === "CONFIRMED" && <p className="text-cloud-slate text-sm">{t("cantCancel")}</p>
        )}
      </section>
      <BookingSummary v={v} />
    </div>
  );
}
