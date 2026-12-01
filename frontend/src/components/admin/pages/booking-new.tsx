"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { adminApi, AdminApiError, call, errorText, type S } from "@/lib/admin/api";
import { addDays, bs, npr, todayNepal } from "@/lib/admin/format";
import { AdminPage, Card, ErrorBox, FilterSelect, Loading } from "../kit";

const SOURCES = [
  { value: "walk-in", label: "Walk-in" },
  { value: "phone", label: "Phone" },
  { value: "email", label: "Email" },
  { value: "ota", label: "Travel site (OTA)" },
  { value: "other", label: "Other" },
] as const;
const METHODS = ["CASH", "CARD", "KHALTI", "ESEWA"] as const;

export function NewBooking() {
  const router = useRouter();
  const today = todayNepal();
  const [stay, setStay] = useState({ checkIn: today, checkOut: addDays(today, 1), adults: 2, children: 0, rooms: 1 });
  const [choice, setChoice] = useState<{ roomTypeId: string; ratePlanCode: string } | null>(null);
  const [guest, setGuest] = useState({ name: "", email: "", phone: "", country: "" });
  const [source, setSource] = useState<(typeof SOURCES)[number]["value"]>("walk-in");
  const [paid, setPaid] = useState<"PAID" | "UNPAID">("UNPAID");
  const [method, setMethod] = useState<(typeof METHODS)[number]>("CASH");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [locale, setLocale] = useState<"en" | "ne">("en");
  const [sendEmail, setSendEmail] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const datesOk = stay.checkOut > stay.checkIn;
  const avail = useQuery({
    queryKey: ["admin-availability", stay],
    queryFn: () =>
      call(
        adminApi().GET("/v1/availability", {
          params: {
            query: {
              checkIn: stay.checkIn,
              checkOut: stay.checkOut,
              adults: stay.adults,
              children: stay.children,
              rooms: stay.rooms,
              locale: "en",
            },
          },
        }),
      ),
    enabled: datesOk && stay.checkIn >= today,
  });
  const quote = useQuery({
    queryKey: ["admin-quote", stay, choice],
    queryFn: () =>
      call(
        adminApi().GET("/v1/admin/bookings/quote", {
          params: {
            query: {
              checkIn: stay.checkIn,
              checkOut: stay.checkOut,
              rooms: stay.rooms,
              roomTypeId: choice?.roomTypeId ?? "",
              ratePlanCode: choice?.ratePlanCode ?? "",
            },
          },
        }),
      ),
    enabled: datesOk && choice !== null,
  });

  const save = useMutation({
    mutationFn: () => {
      if (!choice) throw new Error("Choose a room and rate");
      const body: S["AdminWalkInBooking"] = {
        stay: { ...stay, ...choice },
        guest: {
          name: guest.name,
          email: guest.email,
          phone: guest.phone,
          ...(guest.country ? { country: guest.country } : {}),
        },
        source,
        payment:
          paid === "PAID"
            ? { status: "PAID", provider: method, ...(reference ? { reference } : {}) }
            : { status: "UNPAID" },
        ...(notes ? { notes } : {}),
        locale,
        sendConfirmation: sendEmail && guest.email !== "",
      };
      return call(adminApi().POST("/v1/admin/bookings", { body }));
    },
    onSuccess: (b) => {
      toast.success(`Booked ${b.ref} — room ${b.rooms.join(", ")}`);
      router.push(`/admin/bookings/${b.id}`);
    },
    onError: (e) => {
      if (e instanceof AdminApiError) setErrors(e.failure.fields);
      toast.error(errorText(e));
    },
  });

  const num = (k: "adults" | "children" | "rooms", v: string) => {
    setStay({ ...stay, [k]: Math.max(k === "children" ? 0 : 1, Number(v) || 0) });
    setChoice(null);
  };

  return (
    <AdminPage
      title="New booking"
      description="Walk-in, phone or email booking. It's confirmed straight away; closed dates don't apply to staff."
    >
      <form
        className="grid gap-4 lg:grid-cols-[1fr_22rem] lg:items-start"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!save.isPending) save.mutate();
        }}
      >
        <div className="flex flex-col gap-4">
          <Card title="1. Dates and guests">
            <div className="grid gap-3 sm:grid-cols-5">
              {(["checkIn", "checkOut"] as const).map((k) => (
                <Field
                  key={k}
                  label={k === "checkIn" ? "Check-in" : "Check-out"}
                  hint={bs(stay[k])}
                  error={errors[`stay.${k}`]}
                  className="sm:col-span-1"
                >
                  {(p) => (
                    <Input
                      {...p}
                      type="date"
                      value={stay[k]}
                      min={k === "checkIn" ? addDays(today, -1) : addDays(stay.checkIn, 1)}
                      onChange={(e) => {
                        setStay({ ...stay, [k]: e.target.value });
                        setChoice(null);
                      }}
                    />
                  )}
                </Field>
              ))}
              {(["adults", "children", "rooms"] as const).map((k) => (
                <Field key={k} label={`${k.charAt(0).toUpperCase()}${k.slice(1)}`} error={errors[`stay.${k}`]}>
                  {(p) => (
                    <Input
                      {...p}
                      type="number"
                      inputMode="numeric"
                      min={k === "children" ? 0 : 1}
                      max={20}
                      value={stay[k]}
                      onChange={(e) => {
                        num(k, e.target.value);
                      }}
                    />
                  )}
                </Field>
              ))}
            </div>
          </Card>

          <Card title="2. Room and rate">
            {!datesOk ? (
              <p className="text-rhododendron text-sm">Check-out must be after check-in.</p>
            ) : avail.isPending ? (
              <Loading rows={2} />
            ) : avail.isError ? (
              <ErrorBox error={avail.error} retry={() => void avail.refetch()} />
            ) : (
              <fieldset className="flex flex-col gap-2">
                <legend className="sr-only">Room and rate</legend>
                {avail.data.offers.flatMap((o) =>
                  o.plans.map((p) => {
                    const disabled = o.roomsLeft < stay.rooms || !o.fits;
                    const checked = choice?.roomTypeId === o.roomType.id && choice.ratePlanCode === p.code;
                    return (
                      <label
                        key={`${o.roomType.id}-${p.code}`}
                        className="rounded-input border-hairline-strong has-[:checked]:border-tea-shade has-[:checked]:bg-wash flex cursor-pointer items-center justify-between gap-3 border p-3 text-sm has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50"
                      >
                        <span className="flex items-center gap-3">
                          <input
                            type="radio"
                            name="room"
                            checked={checked}
                            disabled={disabled}
                            onChange={() => {
                              setChoice({ roomTypeId: o.roomType.id, ratePlanCode: p.code });
                            }}
                            className="accent-tea-shade size-4"
                          />
                          <span>
                            <span className="font-medium">{o.roomType.name}</span> · {p.name}
                            <span className="text-cloud-slate block text-xs">
                              {o.roomsLeft} free{!o.fits ? " · too many guests for this room" : ""}
                              {p.unavailableReason ? ` · online: ${p.unavailableReason}` : ""}
                            </span>
                          </span>
                        </span>
                        <span className="tabular-nums">{npr(p.price.totalPaisa)}</span>
                      </label>
                    );
                  }),
                )}
              </fieldset>
            )}
          </Card>

          <Card title="3. Guest">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Full name" required error={errors["guest.name"]}>
                {(p) => (
                  <Input
                    {...p}
                    autoComplete="off"
                    value={guest.name}
                    onChange={(e) => {
                      setGuest({ ...guest, name: e.target.value });
                    }}
                  />
                )}
              </Field>
              <Field label="Phone" required error={errors["guest.phone"]} hint="With country code, e.g. +977 98…">
                {(p) => (
                  <Input
                    {...p}
                    type="tel"
                    value={guest.phone}
                    onChange={(e) => {
                      setGuest({ ...guest, phone: e.target.value });
                    }}
                  />
                )}
              </Field>
              <Field label="Email (optional)" error={errors["guest.email"]}>
                {(p) => (
                  <Input
                    {...p}
                    type="email"
                    value={guest.email}
                    onChange={(e) => {
                      setGuest({ ...guest, email: e.target.value });
                    }}
                  />
                )}
              </Field>
              <Field label="Country (optional)">
                {(p) => (
                  <Input
                    {...p}
                    value={guest.country}
                    onChange={(e) => {
                      setGuest({ ...guest, country: e.target.value });
                    }}
                  />
                )}
              </Field>
              <FilterSelect
                label="How did they book?"
                value={source}
                onChange={(v) => {
                  setSource(v as typeof source);
                }}
                options={[...SOURCES]}
              />
              <FilterSelect
                label="Emails in"
                value={locale}
                onChange={(v) => {
                  setLocale(v as "en" | "ne");
                }}
                options={[
                  { value: "en", label: "English" },
                  { value: "ne", label: "Nepali" },
                ]}
              />
              <Field label="Notes (optional)" className="sm:col-span-2">
                {(p) => (
                  <Input
                    {...p}
                    value={notes}
                    onChange={(e) => {
                      setNotes(e.target.value);
                    }}
                  />
                )}
              </Field>
            </div>
          </Card>
        </div>

        <Card title="4. Payment" className="lg:sticky lg:top-20">
          {quote.data ? (
            <dl className="flex flex-col gap-1.5 text-sm">
              {quote.data.price.lines.map((l, i) => (
                <div key={`${l.kind}-${String(i)}`} className="flex justify-between gap-3">
                  <dt className="text-cloud-slate">{l.label}</dt>
                  <dd className="tabular-nums">{npr(l.amountPaisa)}</dd>
                </div>
              ))}
              <div className="border-hairline flex justify-between border-t pt-2 font-medium">
                <dt>Total</dt>
                <dd className="tabular-nums">{npr(quote.data.price.totalPaisa)}</dd>
              </div>
            </dl>
          ) : (
            <p className="text-cloud-slate text-sm">Choose a room and rate to see the price.</p>
          )}
          <fieldset className="flex flex-col gap-2 text-sm">
            <legend className="sr-only">Payment</legend>
            {(["UNPAID", "PAID"] as const).map((v) => (
              <label key={v} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="paid"
                  checked={paid === v}
                  onChange={() => {
                    setPaid(v);
                  }}
                  className="accent-tea-shade size-4"
                />
                {v === "PAID" ? "Paid now (record it)" : "Pay at the hotel (balance due)"}
              </label>
            ))}
          </fieldset>
          {paid === "PAID" && (
            <>
              <FilterSelect
                label="Method"
                value={method}
                onChange={(v) => {
                  setMethod(v as typeof method);
                }}
                options={METHODS.map((m) => ({
                  value: m,
                  label: m === "CARD" ? "Card terminal" : m.charAt(0) + m.slice(1).toLowerCase(),
                }))}
              />
              <Field label="Receipt / reference (optional)">
                {(p) => (
                  <Input
                    {...p}
                    value={reference}
                    onChange={(e) => {
                      setReference(e.target.value);
                    }}
                  />
                )}
              </Field>
            </>
          )}
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={sendEmail}
              disabled={!guest.email}
              onChange={(e) => {
                setSendEmail(e.target.checked);
              }}
              className="accent-tea-shade size-4"
            />
            Email the confirmation to the guest
          </label>
          <Button type="submit" variant="primary" loading={save.isPending} disabled={!choice || save.isPending}>
            Confirm booking
          </Button>
        </Card>
      </form>
    </AdminPage>
  );
}
