"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Lock } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { adminApi, AdminApiError, call, errorText, type S } from "@/lib/admin/api";
import { addDays, dayShort, npr, todayNepal } from "@/lib/admin/format";
import { cn } from "@/lib/utils";
import {
  AdminPage,
  Card,
  EmptyState,
  ErrorBox,
  FilterSelect,
  LocalizedFields,
  Loading,
  MoneyField,
  Toggle,
  useUrlParams,
  idOf,
} from "../kit";

type Plan = S["AdminRatePlan"];
const cellKey = (planId: string, date: string) => `${planId}|${date}`;

export function Rates() {
  const url = useUrlParams();
  const types = useQuery({ queryKey: ["room-types"], queryFn: () => call(adminApi().GET("/v1/admin/room-types")) });
  const chosen = url.get("type");
  const typeId = chosen !== "" ? chosen : (types.data?.data[0]?.id ?? "");
  const from = url.get("from") || todayNepal();

  return (
    <AdminPage
      title="Rates"
      description="Prices per night for each rate. Select nights (tap, or drag across), then set a price, close or reopen them. Closed nights can't be booked online; staff can still book them."
    >
      {types.isPending ? (
        <Loading />
      ) : types.isError ? (
        <ErrorBox error={types.error} retry={() => void types.refetch()} />
      ) : types.data.data.length === 0 ? (
        <EmptyState title="Add a room type first (Rooms)." />
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <FilterSelect
              label="Room type"
              value={typeId}
              onChange={(v) => {
                url.set({ type: v });
              }}
              options={types.data.data.map((t) => ({ value: t.id, label: t.name.en }))}
            />
            <Button
              variant="secondary"
              size="sm"
              aria-label="Previous 31 days"
              onClick={() => {
                url.set({ from: addDays(from, -31) });
              }}
            >
              <ChevronLeft aria-hidden className="size-4" />
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                url.set({ from: null });
              }}
            >
              From today
            </Button>
            <Button
              variant="secondary"
              size="sm"
              aria-label="Next 31 days"
              onClick={() => {
                url.set({ from: addDays(from, 31) });
              }}
            >
              <ChevronRight aria-hidden className="size-4" />
            </Button>
          </div>
          {typeId && <RateGrid key={`${typeId}-${from}`} roomTypeId={typeId} from={from} />}
        </>
      )}
    </AdminPage>
  );
}

function RateGrid({ roomTypeId, from }: { roomTypeId: string; from: string }) {
  const qc = useQueryClient();
  const key = ["rates", roomTypeId, from];
  const q = useQuery({
    queryKey: key,
    queryFn: () => call(adminApi().GET("/v1/admin/rates", { params: { query: { roomTypeId, from, days: 31 } } })),
  });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const drag = useRef<{ adding: boolean } | null>(null);
  const [price, setPrice] = useState<number | null>(null);

  useEffect(() => {
    const stop = () => {
      drag.current = null;
    };
    window.addEventListener("pointerup", stop);
    return () => {
      window.removeEventListener("pointerup", stop);
    };
  }, []);

  const bulk = useMutation({
    mutationFn: (change: { pricePaisa?: number | null; closed?: boolean }) => {
      const cells = [...selected].map((k) => k.split("|") as [string, string]);
      const ratePlanIds = [...new Set(cells.map((c) => c[0]))];
      const dates = [...new Set(cells.map((c) => c[1]))];
      return call(adminApi().PUT("/v1/admin/rates", { body: { ratePlanIds, dates, ...change } }));
    },
    onSuccess: (r, change) => {
      const what =
        change.closed === true
          ? "closed"
          : change.closed === false
            ? "reopened"
            : change.pricePaisa === null
              ? "back to base rate"
              : `set to ${npr(change.pricePaisa ?? 0)}`;
      toast.success(`${String(r.updated)} night${r.updated === 1 ? "" : "s"} ${what}`);
      setSelected(new Set());
      void qc.invalidateQueries({ queryKey: key });
    },
    onError: (e) => toast.error(errorText(e)),
  });

  if (q.isPending) return <Loading rows={4} />;
  if (q.isError) return <ErrorBox error={q.error} retry={() => void q.refetch()} />;
  const g = q.data;
  const ov = new Map(g.overrides.map((o) => [cellKey(o.ratePlanId, o.date), o]));

  const toggle = (k: string, on?: boolean) => {
    setSelected((s) => {
      const next = new Set(s);
      if (on ?? !next.has(k)) next.add(k);
      else next.delete(k);
      return next;
    });
  };
  const selectAll = (keys: string[]) => {
    setSelected((s) => {
      const allOn = keys.every((k) => s.has(k));
      const next = new Set(s);
      for (const k of keys) {
        if (allOn) next.delete(k);
        else next.add(k);
      }
      return next;
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div
        className="rounded-card border-hairline bg-surface overflow-x-auto border select-none"
        role="region"
        aria-label={`Rates for ${g.roomType.name}`}
        tabIndex={0}
      >
        <table className="border-collapse text-xs">
          <thead>
            <tr>
              <th scope="col" className="bg-surface sticky left-0 z-10 px-3 py-2 text-start">
                Rate <span className="text-cloud-slate font-normal">(base {npr(g.roomType.baseRatePaisa)})</span>
              </th>
              {g.dates.map((d) => (
                <th key={d} scope="col" className="min-w-20 px-1 py-1 text-center">
                  <button
                    type="button"
                    className="hover:bg-wash rounded px-1 py-1 font-medium whitespace-nowrap"
                    onClick={() => {
                      selectAll(g.plans.map((p) => cellKey(p.id, d)));
                    }}
                    aria-label={`Select every rate on ${dayShort(d)}`}
                  >
                    {dayShort(d)}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {g.plans.map((p) => (
              <tr key={p.id} className="border-hairline border-t">
                <th scope="row" className="bg-surface sticky left-0 z-10 px-3 py-2 text-start whitespace-nowrap">
                  <button
                    type="button"
                    className="text-start font-medium hover:underline"
                    onClick={() => {
                      selectAll(g.dates.map((d) => cellKey(p.id, d)));
                    }}
                    aria-label={`Select all 31 nights of ${p.name.en}`}
                  >
                    {p.name.en}
                  </button>
                  <span className="text-cloud-slate block font-normal">
                    {p.code}
                    {p.isActive ? "" : " · off"}
                  </span>
                </th>
                {g.dates.map((d) => {
                  const k = cellKey(p.id, d);
                  const o = ov.get(k);
                  const on = selected.has(k);
                  const value = o?.pricePaisa ?? g.roomType.baseRatePaisa;
                  return (
                    <td key={d} className="border-hairline border-s p-0">
                      <button
                        type="button"
                        aria-pressed={on}
                        aria-label={`${p.name.en}, ${dayShort(d)}: ${npr(value)}${o?.closed ? ", closed" : ""}${o?.pricePaisa ? "" : " (base)"}`}
                        className={cn(
                          "flex h-12 w-full flex-col items-center justify-center gap-0.5 tabular-nums transition-colors",
                          o?.closed && "bg-hairline-strong text-cloud-slate",
                          o?.pricePaisa && !o.closed && "text-terrace font-medium",
                          on && "bg-first-flush text-on-gold outline-tea-shade outline-2 -outline-offset-2",
                        )}
                        onPointerDown={(e) => {
                          e.preventDefault();
                          drag.current = { adding: !on };
                          toggle(k, !on);
                        }}
                        onPointerEnter={() => {
                          if (drag.current) toggle(k, drag.current.adding);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            toggle(k);
                          }
                        }}
                      >
                        <span>{Math.round(value / 100).toLocaleString("en-US")}</span>
                        {o?.closed && <Lock aria-hidden className="size-3" />}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selected.size > 0 && (
        <Card
          title={`${String(selected.size)} night${selected.size === 1 ? "" : "s"} selected`}
          className="border-tea-shade sticky bottom-4 z-20 shadow-lg"
        >
          <div className="flex flex-wrap items-end gap-3">
            <MoneyField label="Price per night" value={price} onChange={setPrice} className="w-56" />
            <Button
              variant="solid"
              size="sm"
              disabled={price === null || bulk.isPending}
              loading={bulk.isPending}
              onClick={() => {
                bulk.mutate({ pricePaisa: price });
              }}
            >
              Set price
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={bulk.isPending}
              onClick={() => {
                bulk.mutate({ pricePaisa: null });
              }}
            >
              Back to base rate
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={bulk.isPending}
              onClick={() => {
                bulk.mutate({ closed: true });
              }}
            >
              Close
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={bulk.isPending}
              onClick={() => {
                bulk.mutate({ closed: false });
              }}
            >
              Reopen
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSelected(new Set());
              }}
            >
              Clear selection
            </Button>
          </div>
        </Card>
      )}

      <Plans roomTypeId={roomTypeId} plans={g.plans} onSaved={() => void qc.invalidateQueries({ queryKey: key })} />
    </div>
  );
}

const emptyPlan = {
  code: "",
  name: { en: "" } as { en: string; ne?: string },
  refundable: true,
  breakfastIncluded: true,
  cancellationDays: 3,
  minNights: 1,
  isActive: true,
};

function Plans({ roomTypeId, plans, onSaved }: { roomTypeId: string; plans: Plan[]; onSaved: () => void }) {
  const [edit, setEdit] = useState<Plan | "new" | null>(null);
  const [form, setForm] = useState(emptyPlan);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useMutation({
    mutationFn: () => {
      const { code, ...rest } = form;
      return edit === "new"
        ? call(adminApi().POST("/v1/admin/rate-plans", { body: { roomTypeId, code, ...rest } }))
        : call(adminApi().PATCH("/v1/admin/rate-plans/{id}", { params: { path: { id: idOf(edit) } }, body: rest }));
    },
    onSuccess: (p) => {
      toast.success(`Rate "${p.name.en}" saved`);
      setEdit(null);
      onSaved();
    },
    onError: (e) => {
      if (e instanceof AdminApiError) setErrors(e.failure.fields);
      toast.error(errorText(e));
    },
  });
  const open = (p: Plan | "new") => {
    setErrors({});
    setForm(
      p === "new"
        ? emptyPlan
        : {
            code: p.code,
            name: p.name,
            refundable: p.refundable,
            breakfastIncluded: p.breakfastIncluded,
            cancellationDays: p.cancellationDays,
            minNights: p.minNights,
            isActive: p.isActive,
          },
    );
    setEdit(p);
  };
  return (
    <Card
      title="Rate plans"
      actions={
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            open("new");
          }}
        >
          New rate
        </Button>
      }
    >
      <ul className="divide-hairline flex flex-col divide-y text-sm">
        {plans.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span>
              <span className="font-medium">{p.name.en}</span> <span className="text-cloud-slate">({p.code})</span>
              <span className="text-cloud-slate block text-xs">
                {p.breakfastIncluded ? "Breakfast included" : "Room only"} ·{" "}
                {p.refundable ? `Free cancellation until ${String(p.cancellationDays)} days before` : "Non-refundable"}{" "}
                · min {p.minNights} night{p.minNights === 1 ? "" : "s"}
                {p.isActive ? "" : " · switched off"}
              </span>
            </span>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                open(p);
              }}
            >
              Edit
            </Button>
          </li>
        ))}
      </ul>
      <Dialog
        open={edit !== null}
        onOpenChange={(o) => {
          if (!o) setEdit(null);
        }}
        title={edit === "new" ? "New rate" : "Edit rate"}
        footer={
          <Button
            variant="solid"
            loading={save.isPending}
            disabled={save.isPending}
            onClick={() => {
              save.mutate();
            }}
          >
            Save rate
          </Button>
        }
      >
        <div className="flex flex-col gap-4">
          {edit === "new" && (
            <Field label="Code" hint="Short id, e.g. nonref-bb" required error={errors.code}>
              {(p) => (
                <Input
                  {...p}
                  value={form.code}
                  onChange={(e) => {
                    setForm({ ...form, code: e.target.value });
                  }}
                />
              )}
            </Field>
          )}
          <LocalizedFields
            label="Name guests see"
            value={form.name}
            onChange={(name) => {
              setForm({ ...form, name });
            }}
            error={errors["name.en"]}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Free cancellation until (days before check-in)" error={errors.cancellationDays}>
              {(p) => (
                <Input
                  {...p}
                  type="number"
                  min={0}
                  max={60}
                  value={form.cancellationDays}
                  onChange={(e) => {
                    setForm({ ...form, cancellationDays: Number(e.target.value) });
                  }}
                />
              )}
            </Field>
            <Field label="Minimum nights" error={errors.minNights}>
              {(p) => (
                <Input
                  {...p}
                  type="number"
                  min={1}
                  max={30}
                  value={form.minNights}
                  onChange={(e) => {
                    setForm({ ...form, minNights: Number(e.target.value) });
                  }}
                />
              )}
            </Field>
          </div>
          {(
            [
              ["refundable", "Refundable"],
              ["breakfastIncluded", "Breakfast included"],
              ["isActive", "Offered online"],
            ] as const
          ).map(([k, label]) => (
            <div key={k} className="flex items-center justify-between gap-3 text-sm">
              <span>{label}</span>
              <Toggle
                label={label}
                checked={form[k]}
                onChange={(v) => {
                  setForm({ ...form, [k]: v });
                }}
              />
            </div>
          ))}
        </div>
      </Dialog>
    </Card>
  );
}
