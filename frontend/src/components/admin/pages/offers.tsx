"use client";

import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { adminApi, AdminApiError, call, errorText } from "@/lib/admin/api";
import { addDays, day, npr, todayNepal } from "@/lib/admin/format";
import {
  AdminPage,
  Card,
  ConfirmButton,
  EmptyState,
  ErrorBox,
  FilterSelect,
  LoadMore,
  Loading,
  MoneyField,
} from "../kit";

const dateInput = (iso: string) => iso.slice(0, 10);
/** Start of the day (Nepal) for "valid from", end of the day for "valid to". */
const startOf = (d: string) => new Date(`${d}T00:00:00+05:45`).toISOString();
const endOf = (d: string) => new Date(`${d}T23:59:59+05:45`).toISOString();

interface PromoForm {
  code: string;
  kind: "percent" | "amount";
  percentOff: number;
  /** null while the money field is empty / invalid. */
  amountOffPaisa: number | null;
  from: string;
  to: string;
  maxUses: string;
  influencer: string;
}
interface VoucherForm {
  amountPaisa: number | null;
  buyerEmail: string;
  recipientName: string;
  message: string;
  expires: string;
}

export function Offers() {
  return (
    <AdminPage
      title="Offers & vouchers"
      description="Promo codes give a discount on the room price (not on add-ons or taxes). Gift vouchers are prepaid credit."
    >
      <PromoCodes />
      <Vouchers />
    </AdminPage>
  );
}

function PromoCodes() {
  const qc = useQueryClient();
  const q = useInfiniteQuery({
    queryKey: ["promo-codes"],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      call(
        adminApi().GET("/v1/admin/promo-codes", {
          params: { query: { limit: 30, ...(pageParam ? { cursor: pageParam } : {}) } },
        }),
      ),
    getNextPageParam: (l) => l.nextCursor ?? undefined,
  });
  const today = todayNepal();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<PromoForm>({
    code: "",
    kind: "percent",
    percentOff: 10,
    amountOffPaisa: 100_000,
    from: today,
    to: addDays(today, 30),
    maxUses: "",
    influencer: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const refresh = () => void qc.invalidateQueries({ queryKey: ["promo-codes"] });

  const create = useMutation({
    mutationFn: () =>
      call(
        adminApi().POST("/v1/admin/promo-codes", {
          body: {
            code: form.code,
            percentOff: form.kind === "percent" ? form.percentOff : null,
            amountOffPaisa: form.kind === "amount" ? form.amountOffPaisa : null,
            validFrom: startOf(form.from),
            validTo: endOf(form.to),
            maxUses: form.maxUses ? Number(form.maxUses) : null,
            influencer: form.influencer || null,
          },
        }),
      ),
    onSuccess: (p) => {
      toast.success(`Code ${p.code} created`);
      setOpen(false);
      refresh();
    },
    onError: (e) => {
      if (e instanceof AdminApiError) setErrors(e.failure.fields);
      toast.error(errorText(e));
    },
  });
  const end = useMutation({
    mutationFn: (id: string) =>
      call(
        adminApi().PATCH("/v1/admin/promo-codes/{id}", {
          params: { path: { id } },
          body: { validTo: new Date().toISOString() },
        }),
      ),
    onSuccess: (p) => {
      toast.success(`Code ${p.code} ended`);
      refresh();
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => call(adminApi().DELETE("/v1/admin/promo-codes/{id}", { params: { path: { id } } })),
    onSuccess: () => {
      toast.success("Code deleted");
      refresh();
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const rows = q.data?.pages.flatMap((p) => p.data) ?? [];
  const now = Date.now();

  return (
    <Card
      title="Promo codes"
      actions={
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            setErrors({});
            setOpen(true);
          }}
        >
          New code
        </Button>
      }
    >
      {q.isPending ? (
        <Loading />
      ) : q.isError ? (
        <ErrorBox error={q.error} retry={() => void q.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title="No promo codes." />
      ) : (
        <ul className="divide-hairline flex flex-col divide-y text-sm">
          {rows.map((p) => {
            const live =
              Date.parse(p.validFrom) <= now &&
              now <= Date.parse(p.validTo) &&
              (p.maxUses === null || p.used < p.maxUses);
            return (
              <li key={p.id} className="flex flex-wrap items-center gap-3 py-2">
                <span className="w-32 font-mono font-medium">{p.code}</span>
                <span className="flex-1">
                  {p.percentOff ? `${String(p.percentOff)}% off` : `${npr(p.amountOffPaisa ?? 0)} off`} ·{" "}
                  {day(p.validFrom)} – {day(p.validTo)}
                  <span className="text-cloud-slate block text-xs">
                    Used {p.used}
                    {p.maxUses ? ` of ${String(p.maxUses)}` : ""}
                    {p.influencer ? ` · ${p.influencer}` : ""} · {live ? "active" : "not active"}
                  </span>
                </span>
                {live && (
                  <ConfirmButton
                    variant="ghost"
                    label="End now"
                    title={`End ${p.code} now?`}
                    consequence="Guests can't use it from now on. Past bookings keep their discount."
                    confirmLabel="End code"
                    onConfirm={() => {
                      end.mutate(p.id);
                    }}
                  />
                )}
                {p.used === 0 && (
                  <ConfirmButton
                    variant="ghost"
                    label="Delete"
                    title={`Delete ${p.code}?`}
                    consequence="It has never been used, so nothing else changes."
                    confirmLabel="Delete code"
                    onConfirm={() => {
                      remove.mutate(p.id);
                    }}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
      <LoadMore hasMore={q.hasNextPage} loading={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()} />
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="New promo code"
        footer={
          <Button
            variant="solid"
            loading={create.isPending}
            disabled={create.isPending || !form.code}
            onClick={() => {
              create.mutate();
            }}
          >
            Create code
          </Button>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Code" hint="e.g. MONSOON15" required error={errors.code}>
            {(p) => (
              <Input
                {...p}
                value={form.code}
                onChange={(e) => {
                  setForm({ ...form, code: e.target.value.toUpperCase() });
                }}
              />
            )}
          </Field>
          <FilterSelect
            label="Discount"
            value={form.kind}
            onChange={(v) => {
              setForm({ ...form, kind: v as "percent" | "amount" });
            }}
            options={[
              { value: "percent", label: "Percentage" },
              { value: "amount", label: "Fixed amount" },
            ]}
          />
          {form.kind === "percent" ? (
            <Field label="Percent off" error={errors.percentOff}>
              {(p) => (
                <Input
                  {...p}
                  type="number"
                  min={1}
                  max={100}
                  value={form.percentOff}
                  onChange={(e) => {
                    setForm({ ...form, percentOff: Number(e.target.value) });
                  }}
                />
              )}
            </Field>
          ) : (
            <MoneyField
              label="Amount off the stay"
              value={form.amountOffPaisa}
              onChange={(v) => {
                setForm({ ...form, amountOffPaisa: v });
              }}
              error={errors.amountOffPaisa}
            />
          )}
          <Field label="Maximum uses (optional)">
            {(p) => (
              <Input
                {...p}
                type="number"
                min={1}
                value={form.maxUses}
                onChange={(e) => {
                  setForm({ ...form, maxUses: e.target.value });
                }}
              />
            )}
          </Field>
          <Field label="Valid from" error={errors.validFrom}>
            {(p) => (
              <Input
                {...p}
                type="date"
                value={form.from}
                onChange={(e) => {
                  setForm({ ...form, from: e.target.value });
                }}
              />
            )}
          </Field>
          <Field label="Valid until (end of day)" error={errors.validTo}>
            {(p) => (
              <Input
                {...p}
                type="date"
                value={form.to}
                onChange={(e) => {
                  setForm({ ...form, to: e.target.value });
                }}
              />
            )}
          </Field>
          <Field label="Given to (influencer / partner, optional)" className="sm:col-span-2">
            {(p) => (
              <Input
                {...p}
                value={form.influencer}
                onChange={(e) => {
                  setForm({ ...form, influencer: e.target.value });
                }}
              />
            )}
          </Field>
        </div>
      </Dialog>
    </Card>
  );
}

function Vouchers() {
  const qc = useQueryClient();
  const q = useInfiniteQuery({
    queryKey: ["vouchers"],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      call(
        adminApi().GET("/v1/admin/vouchers", {
          params: { query: { limit: 30, ...(pageParam ? { cursor: pageParam } : {}) } },
        }),
      ),
    getNextPageParam: (l) => l.nextCursor ?? undefined,
  });
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<VoucherForm>({
    amountPaisa: 1_000_000,
    buyerEmail: "",
    recipientName: "",
    message: "",
    expires: addDays(todayNepal(), 365),
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const create = useMutation({
    mutationFn: () =>
      call(
        adminApi().POST("/v1/admin/vouchers", {
          body: {
            amountPaisa: form.amountPaisa ?? 0,
            buyerEmail: form.buyerEmail,
            recipientName: form.recipientName,
            message: form.message || null,
            expiresAt: endOf(form.expires),
          },
        }),
      ),
    onSuccess: (v) => {
      toast.success(`Voucher ${v.code} issued — write the code on the card`);
      setOpen(false);
      void qc.invalidateQueries({ queryKey: ["vouchers"] });
    },
    onError: (e) => {
      if (e instanceof AdminApiError) setErrors(e.failure.fields);
      toast.error(errorText(e));
    },
  });
  const rows = q.data?.pages.flatMap((p) => p.data) ?? [];
  return (
    <Card
      title="Gift vouchers"
      actions={
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            setErrors({});
            setOpen(true);
          }}
        >
          Issue voucher
        </Button>
      }
    >
      {q.isPending ? (
        <Loading />
      ) : q.isError ? (
        <ErrorBox error={q.error} retry={() => void q.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title="No gift vouchers yet." />
      ) : (
        <ul className="divide-hairline flex flex-col divide-y text-sm">
          {rows.map((v) => (
            <li key={v.id} className="flex flex-wrap items-center gap-3 py-2">
              <span className="font-mono font-medium">{v.code}</span>
              <span className="flex-1">
                For {v.recipientName} · {npr(v.balancePaisa)} left of {npr(v.amountPaisa)}
                <span className="text-cloud-slate block text-xs">
                  Bought by {v.buyerEmail} · expires {day(v.expiresAt)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <LoadMore hasMore={q.hasNextPage} loading={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()} />
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Issue a gift voucher"
        description="For vouchers sold at reception or given as a gift. Take the payment first."
        footer={
          <Button
            variant="solid"
            loading={create.isPending}
            disabled={create.isPending}
            onClick={() => {
              create.mutate();
            }}
          >
            Issue voucher
          </Button>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <MoneyField
            label="Value"
            value={form.amountPaisa}
            onChange={(v) => {
              setForm({ ...form, amountPaisa: v });
            }}
            error={errors.amountPaisa}
          />
          <Field label="Expires (end of day)" error={errors.expiresAt}>
            {(p) => (
              <Input
                {...p}
                type="date"
                value={dateInput(form.expires)}
                onChange={(e) => {
                  setForm({ ...form, expires: e.target.value });
                }}
              />
            )}
          </Field>
          <Field label="For (recipient)" required error={errors.recipientName}>
            {(p) => (
              <Input
                {...p}
                value={form.recipientName}
                onChange={(e) => {
                  setForm({ ...form, recipientName: e.target.value });
                }}
              />
            )}
          </Field>
          <Field label="Buyer's email" required error={errors.buyerEmail}>
            {(p) => (
              <Input
                {...p}
                type="email"
                value={form.buyerEmail}
                onChange={(e) => {
                  setForm({ ...form, buyerEmail: e.target.value });
                }}
              />
            )}
          </Field>
          <Field label="Message (optional)" className="sm:col-span-2">
            {(p) => (
              <Input
                {...p}
                value={form.message}
                onChange={(e) => {
                  setForm({ ...form, message: e.target.value });
                }}
              />
            )}
          </Field>
        </div>
      </Dialog>
    </Card>
  );
}
