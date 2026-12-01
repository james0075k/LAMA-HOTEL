"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { adminApi, call, errorText, type S } from "@/lib/admin/api";
import { bs, dateTime, day, npr } from "@/lib/admin/format";
import { AdminPage, Card, ConfirmButton, ErrorBox, FilterSelect, Loading, MoneyField, StatusBadge } from "../kit";
import { useMe } from "../shell";

type Booking = S["AdminBooking"];
type Action = S["AdminBookingStatusChange"]["action"];
const PROVIDERS = ["CASH", "CARD", "KHALTI", "ESEWA"] as const;

const ACTION_COPY: Record<
  Exclude<Action, "cancel">,
  { label: string; title: string; consequence: string; done: string }
> = {
  "check-in": {
    label: "Check in",
    title: "Check this guest in?",
    consequence: "The booking shows as in house from now.",
    done: "Checked in",
  },
  "check-out": {
    label: "Check out",
    title: "Check this guest out?",
    consequence: "If they leave before the last night, tonight and later nights go back on sale.",
    done: "Checked out",
  },
  "no-show": {
    label: "Mark no-show",
    title: "Mark as no-show?",
    consequence: "The first night stays charged; the remaining nights go back on sale.",
    done: "Marked as no-show",
  },
  resolve: {
    label: "Resolve (assign a room)",
    title: "Assign a free room and confirm?",
    consequence: "We'll take a free room of the same type for these nights. If none is free, you'll be told.",
    done: "Booking confirmed",
  },
};

export function BookingDetail({ id }: { id: string }) {
  const me = useMe();
  const qc = useQueryClient();
  const key = ["booking", id];
  const q = useQuery({
    queryKey: key,
    queryFn: () => call(adminApi().GET("/v1/admin/bookings/{id}", { params: { path: { id } } })),
  });
  const done = (b: Booking, message: string) => {
    qc.setQueryData(key, b);
    void qc.invalidateQueries({ queryKey: ["bookings"] });
    toast.success(`${message} — ${b.ref}`);
  };

  const status = useMutation({
    mutationFn: (body: S["AdminBookingStatusChange"]) =>
      call(adminApi().POST("/v1/admin/bookings/{id}/status", { params: { path: { id } }, body })),
    onError: (e) => toast.error(errorText(e)),
  });

  if (q.isPending) return <Loading rows={8} />;
  if (q.isError) return <ErrorBox error={q.error} retry={() => void q.refetch()} />;
  const b = q.data;

  return (
    <AdminPage
      title={`Booking ${b.ref}`}
      description={
        <span className="flex flex-wrap items-center gap-2">
          <StatusBadge status={b.status} /> {b.source} · made {dateTime(b.createdAt)}
        </span>
      }
      actions={
        <>
          {b.actions
            .filter((a): a is Exclude<Action, "cancel"> => a !== "cancel" && a !== ("record-payment" as Action))
            .map((a) => (
              <ConfirmButton
                key={a}
                variant={a === "check-in" || a === "resolve" ? "primary" : "secondary"}
                label={ACTION_COPY[a].label}
                title={ACTION_COPY[a].title}
                consequence={ACTION_COPY[a].consequence}
                confirmLabel={ACTION_COPY[a].label}
                busy={status.isPending}
                onConfirm={() => {
                  status.mutate(
                    { action: a },
                    {
                      onSuccess: (r) => {
                        done(r, ACTION_COPY[a].done);
                      },
                    },
                  );
                }}
              />
            ))}
          {b.actions.includes("cancel") && (
            <CancelButton
              b={b}
              canChooseRefund={me.can("bookings:refund")}
              onDone={(r) => {
                done(r, "Cancelled");
              }}
            />
          )}
        </>
      }
    >
      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Guest">
          {b.guest ? (
            <dl className="flex flex-col gap-1 text-sm">
              <dt className="sr-only">Name</dt>
              <dd className="text-tea-shade font-medium">
                <Link href={`/admin/guests/${b.guest.id}`} className="underline-offset-4 hover:underline">
                  {b.guest.name}
                </Link>
              </dd>
              {b.guest.phone && (
                <dd>
                  <a href={`tel:${b.guest.phone.replace(/\s/g, "")}`} className="underline-offset-4 hover:underline">
                    {b.guest.phone}
                  </a>
                </dd>
              )}
              {b.guest.email && (
                <dd>
                  <a href={`mailto:${b.guest.email}`} className="underline-offset-4 hover:underline">
                    {b.guest.email}
                  </a>
                </dd>
              )}
              <dd className="text-cloud-slate">Language: {b.locale === "ne" ? "Nepali" : "English"}</dd>
            </dl>
          ) : (
            <p className="text-cloud-slate text-sm">No guest details yet (unpaid hold).</p>
          )}
          {b.notes && (
            <p className="bg-wash rounded p-3 text-sm">
              <span className="text-cloud-slate block text-xs">Guest&apos;s note</span>
              {b.notes}
            </p>
          )}
        </Card>

        <Card title="Stay">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
            {b.nights > 0 && (
              <>
                <dt className="text-cloud-slate">Check-in</dt>
                <dd>
                  {day(b.checkIn)} <span className="text-cloud-slate">· {bs(b.checkIn)}</span>
                </dd>
                <dt className="text-cloud-slate">Check-out</dt>
                <dd>
                  {day(b.checkOut)} <span className="text-cloud-slate">· {bs(b.checkOut)}</span>
                </dd>
                <dt className="text-cloud-slate">Room</dt>
                <dd>
                  {b.roomType} · {b.rooms.length ? b.rooms.join(", ") : "not assigned"}
                </dd>
                <dt className="text-cloud-slate">Rate</dt>
                <dd>{b.ratePlan ? `${b.ratePlan.name}${b.ratePlan.refundable ? "" : " (non-refundable)"}` : "—"}</dd>
              </>
            )}
            <dt className="text-cloud-slate">Guests</dt>
            <dd>
              {b.adults} adult{b.adults === 1 ? "" : "s"}
              {b.children > 0 ? `, ${String(b.children)} child${b.children === 1 ? "" : "ren"}` : ""}
            </dd>
            {b.experienceItems.map((e) => (
              <div key={`${e.name}-${e.startsAt}`} className="contents">
                <dt className="text-cloud-slate">Experience</dt>
                <dd>
                  {e.name} · {dateTime(e.startsAt)} · {e.guests}
                </dd>
              </div>
            ))}
            {b.promoCode && (
              <>
                <dt className="text-cloud-slate">Promo</dt>
                <dd className="font-mono">{b.promoCode}</dd>
              </>
            )}
          </dl>
          <Button
            variant="ghost"
            size="sm"
            className="w-fit"
            onClick={() => {
              void navigator.clipboard.writeText(b.manageUrl).then(() => toast.success("Guest link copied"));
            }}
          >
            <Copy aria-hidden className="size-4" />
            Copy guest&apos;s manage link
          </Button>
        </Card>

        <Card title="Price">
          {b.price ? (
            <dl className="flex flex-col gap-1.5 text-sm">
              {b.price.lines.map((l, i) => (
                <div key={`${l.kind}-${String(i)}`} className="flex justify-between gap-3">
                  <dt className="text-cloud-slate">{l.label}</dt>
                  <dd className="tabular-nums">{npr(l.amountPaisa)}</dd>
                </div>
              ))}
              <div className="border-hairline flex justify-between gap-3 border-t pt-2 font-medium">
                <dt>Total</dt>
                <dd className="tabular-nums">{npr(b.totalPaisa)}</dd>
              </div>
            </dl>
          ) : (
            <p className="text-sm">Total {npr(b.totalPaisa)}</p>
          )}
          <p className="text-sm">
            Paid <strong className="tabular-nums">{npr(b.paidPaisa)}</strong>
            {b.balancePaisa > 0 && <span className="text-rhododendron"> · owes {npr(b.balancePaisa)}</span>}
          </p>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Payments b={b} onDone={done} />
        <Notes b={b} onDone={done} />
      </div>

      <Card title="History">
        <ol className="flex flex-col gap-1.5 text-sm">
          {b.history.map((h, i) => (
            <li key={`${h.at}-${String(i)}`} className="flex flex-wrap gap-x-3">
              <span className="text-cloud-slate tabular-nums">{dateTime(h.at)}</span>
              <span>{h.action}</span>
              {h.by && <span className="text-cloud-slate">by {h.by}</span>}
            </li>
          ))}
        </ol>
      </Card>
    </AdminPage>
  );
}

function CancelButton({
  b,
  canChooseRefund,
  onDone,
}: {
  b: Booking;
  canChooseRefund: boolean;
  onDone: (b: Booking) => void;
}) {
  const [refund, setRefund] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const m = useMutation({
    mutationFn: () =>
      call(
        adminApi().POST("/v1/admin/bookings/{id}/status", {
          params: { path: { id: b.id } },
          body: {
            action: "cancel",
            ...(note ? { note } : {}),
            ...(canChooseRefund && refund !== null ? { refundPaisa: refund } : {}),
          },
        }),
      ),
    onSuccess: onDone,
    onError: (e) => toast.error(errorText(e)),
  });
  return (
    <ConfirmButton
      label="Cancel booking"
      title={`Cancel ${b.ref}?`}
      consequence={
        b.paidPaisa > 0
          ? "The rooms and places are released. The guest is refunded what the rate's cancellation policy allows (recorded for you to send), and emailed."
          : "The rooms and places are released. Nothing was paid."
      }
      confirmLabel="Cancel booking"
      busy={m.isPending}
      onConfirm={() => {
        m.mutate();
      }}
    >
      <div className="flex flex-col gap-4">
        {canChooseRefund && b.paidPaisa > 0 && (
          <MoneyField
            label="Refund amount (leave empty for the policy amount)"
            value={refund}
            onChange={setRefund}
            allowEmpty
            hint={`Paid so far: ${npr(b.paidPaisa)}`}
          />
        )}
        <Field label="Reason (shown in the history)">
          {(p) => (
            <Input
              {...p}
              value={note}
              onChange={(e) => {
                setNote(e.target.value);
              }}
            />
          )}
        </Field>
      </div>
    </ConfirmButton>
  );
}

function Payments({ b, onDone }: { b: Booking; onDone: (b: Booking, message: string) => void }) {
  const me = useMe();
  const [amount, setAmount] = useState<number | null>(b.balancePaisa);
  const [provider, setProvider] = useState<(typeof PROVIDERS)[number]>("CASH");
  const [reference, setReference] = useState("");
  const record = useMutation({
    mutationFn: () =>
      call(
        adminApi().POST("/v1/admin/bookings/{id}/payments", {
          params: { path: { id: b.id } },
          body: { provider, amountPaisa: amount ?? 0, ...(reference ? { reference } : {}) },
        }),
      ),
    onSuccess: (r) => {
      onDone(r, `Payment of ${npr(amount ?? 0)} recorded`);
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const refund = useMutation({
    mutationFn: (v: { id: string; status: "REFUNDED" | "CANCELLED"; reference?: string }) =>
      call(
        adminApi().PATCH("/v1/admin/refunds/{id}", {
          params: { path: { id: v.id } },
          body: { status: v.status, ...(v.reference ? { reference: v.reference } : {}) },
        }),
      ),
    onSuccess: (r, v) => {
      onDone(r, v.status === "REFUNDED" ? "Refund marked as sent" : "Refund cancelled");
    },
    onError: (e) => toast.error(errorText(e)),
  });

  return (
    <Card title="Payments">
      {b.payments.length === 0 ? (
        <p className="text-cloud-slate text-sm">No payments yet.</p>
      ) : (
        <ul className="divide-hairline flex flex-col divide-y text-sm">
          {b.payments.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>
                <span className={p.amountPaisa < 0 ? "text-terrace" : ""}>
                  {p.amountPaisa < 0 ? "Refund" : "Payment"}
                </span>{" "}
                · {p.provider}
                <span className="text-cloud-slate block text-xs">
                  {dateTime(p.updatedAt)}
                  {p.providerRef ? ` · ref ${p.providerRef}` : ""}
                  {p.note ? ` · ${p.note}` : ""}
                </span>
              </span>
              <span className="flex items-center gap-2">
                <span className="tabular-nums">{npr(p.amountPaisa)}</span>
                <StatusBadge status={p.status} />
                {p.amountPaisa < 0 && p.status === "PENDING" && me.can("bookings:refund") && (
                  <ConfirmButton
                    label="Mark sent"
                    title="Refund sent to the guest?"
                    consequence="Send it through the gateway or by bank first, then record it here with the reference."
                    confirmLabel="Refund sent"
                    busy={refund.isPending}
                    onConfirm={() => {
                      refund.mutate({ id: p.id, status: "REFUNDED", reference });
                    }}
                  >
                    <Field label="Gateway / bank reference">
                      {(f) => (
                        <Input
                          {...f}
                          value={reference}
                          onChange={(e) => {
                            setReference(e.target.value);
                          }}
                        />
                      )}
                    </Field>
                  </ConfirmButton>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      {b.actions.includes("record-payment") && (
        <form
          className="border-hairline grid items-end gap-3 border-t pt-4 sm:grid-cols-[1fr_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            if (amount && !record.isPending) record.mutate();
          }}
        >
          <MoneyField label="Take payment" value={amount} onChange={setAmount} hint={`Owed: ${npr(b.balancePaisa)}`} />
          <FilterSelect
            label="Method"
            value={provider}
            onChange={(v) => {
              setProvider(v as (typeof PROVIDERS)[number]);
            }}
            options={PROVIDERS.map((p) => ({
              value: p,
              label: p === "CARD" ? "Card terminal" : p.charAt(0) + p.slice(1).toLowerCase(),
            }))}
          />
          <Field label="Receipt / reference (optional)" className="sm:col-span-2">
            {(f) => (
              <Input
                {...f}
                value={reference}
                onChange={(e) => {
                  setReference(e.target.value);
                }}
              />
            )}
          </Field>
          <Button
            type="submit"
            variant="solid"
            size="sm"
            loading={record.isPending}
            disabled={!amount || record.isPending}
            className="w-fit"
          >
            Record payment
          </Button>
        </form>
      )}
    </Card>
  );
}

function Notes({ b, onDone }: { b: Booking; onDone: (b: Booking, message: string) => void }) {
  const [text, setText] = useState(b.staffNotes ?? "");
  const m = useMutation({
    mutationFn: () =>
      call(
        adminApi().PATCH("/v1/admin/bookings/{id}/notes", {
          params: { path: { id: b.id } },
          body: { staffNotes: text || null },
        }),
      ),
    onSuccess: (r) => {
      onDone(r, "Notes saved");
    },
    onError: (e) => toast.error(errorText(e)),
  });
  return (
    <Card title="Staff notes">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          m.mutate();
        }}
      >
        <label htmlFor="staff-notes" className="text-cloud-slate text-xs">
          Only staff see these (airport pickup, allergies, VIP…)
        </label>
        <textarea
          id="staff-notes"
          rows={4}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
          }}
          className="rounded-input border-hairline-strong bg-surface w-full border px-4 py-3 text-sm"
        />
        <Button
          type="submit"
          size="sm"
          variant="secondary"
          loading={m.isPending}
          disabled={m.isPending || text === (b.staffNotes ?? "")}
          className="w-fit"
        >
          Save notes
        </Button>
      </form>
    </Card>
  );
}
