"use client";

import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { adminApi, call, errorText, type S } from "@/lib/admin/api";
import { dateTime, day } from "@/lib/admin/format";
import { cn } from "@/lib/utils";
import {
  AdminPage,
  Card,
  EmptyState,
  ErrorBox,
  FilterSelect,
  LoadMore,
  Loading,
  StatusBadge,
  useUrlParams,
} from "../kit";
import { useMe } from "../shell";

const DINING = ["REQUESTED", "CONFIRMED", "DECLINED", "CANCELLED"] as const;
const EVENTS = ["NEW", "CONTACTED", "CONFIRMED", "DECLINED", "CLOSED"] as const;
const MEAL: Record<string, string> = { BREAKFAST: "Breakfast", LUNCH: "Lunch", DINNER: "Dinner", BBQ: "Open BBQ" };
const EVENT_TYPE: Record<string, string> = {
  WEDDING: "Wedding",
  CORPORATE: "Company event",
  PRIVATE_DINING: "Private dining",
  BIRTHDAY: "Birthday",
  OTHER: "Other",
};

export function DiningEvents() {
  const me = useMe();
  const url = useUrlParams();
  const tabs = [
    ...(me.can("dining:manage") ? [{ value: "dining", label: "Table requests" }] : []),
    ...(me.can("inquiries:manage") ? [{ value: "events", label: "Event enquiries" }] : []),
  ];
  const tab = tabs.some((t) => t.value === url.get("tab")) ? url.get("tab") : (tabs[0]?.value ?? "dining");
  return (
    <AdminPage
      title="Dining & events"
      description="Reply to every request within a day. Guests got an email saying you'd be in touch."
    >
      <div role="tablist" aria-label="Requests" className="border-hairline flex gap-1 border-b">
        {tabs.map((t) => (
          <button
            key={t.value}
            role="tab"
            aria-selected={tab === t.value}
            onClick={() => {
              url.set({ tab: t.value, status: null });
            }}
            className={cn(
              "min-h-11 px-4 text-sm",
              tab === t.value ? "border-first-flush text-tea-shade border-b-2 font-medium" : "text-cloud-slate",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel">{tab === "events" ? <Events /> : <Dining />}</div>
    </AdminPage>
  );
}

function Notes({ initial, onSave }: { initial: string | null; onSave: (v: string | null) => void }) {
  const [v, setV] = useState(initial ?? "");
  return (
    <div className="flex flex-col gap-2">
      <label className="text-cloud-slate text-xs">
        Staff notes
        <textarea
          rows={2}
          value={v}
          onChange={(e) => {
            setV(e.target.value);
          }}
          className="rounded-input border-hairline-strong bg-surface mt-1 block w-full border px-3 py-2 text-sm"
        />
      </label>
      {v !== (initial ?? "") && (
        <Button
          size="sm"
          variant="secondary"
          className="w-fit"
          onClick={() => {
            onSave(v || null);
          }}
        >
          Save notes
        </Button>
      )}
    </div>
  );
}

function Dining() {
  const url = useUrlParams();
  const qc = useQueryClient();
  const status = (url.get("status") || undefined) as (typeof DINING)[number] | undefined;
  const date = url.get("date") || undefined;
  const q = useInfiniteQuery({
    queryKey: ["dining", status, date],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      call(
        adminApi().GET("/v1/admin/dining/reservations", {
          params: {
            query: {
              limit: 30,
              ...(status ? { status } : {}),
              ...(date ? { date } : {}),
              ...(pageParam ? { cursor: pageParam } : {}),
            },
          },
        }),
      ),
    getNextPageParam: (l) => l.nextCursor ?? undefined,
  });
  const update = useMutation({
    mutationFn: (v: { id: string; body: S["DiningReservationUpdate"] }) =>
      call(adminApi().PATCH("/v1/admin/dining/reservations/{id}", { params: { path: { id: v.id } }, body: v.body })),
    onSuccess: (r) => {
      toast.success(`Table for ${r.name} — ${r.status.toLowerCase()}`);
      void qc.invalidateQueries({ queryKey: ["dining"] });
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const rows = q.data?.pages.flatMap((p) => p.data) ?? [];
  return (
    <div className="flex flex-col gap-4 pt-4">
      <div className="flex flex-wrap items-end gap-3">
        <FilterSelect
          label="Status"
          value={url.get("status")}
          onChange={(v) => {
            url.set({ status: v });
          }}
          options={[{ value: "", label: "All" }, ...DINING.map((s) => ({ value: s, label: s.toLowerCase() }))]}
        />
        <label className="text-cloud-slate flex flex-col gap-1 text-xs">
          Date
          <input
            type="date"
            value={url.get("date")}
            onChange={(e) => {
              url.set({ date: e.target.value });
            }}
            className="rounded-input border-hairline-strong bg-surface h-11 border px-3 text-sm"
          />
        </label>
      </div>
      {q.isPending ? (
        <Loading />
      ) : q.isError ? (
        <ErrorBox error={q.error} retry={() => void q.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title="No table requests here." />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {rows.map((r) => (
            <li key={r.id}>
              <Card
                title={
                  <span>
                    {MEAL[r.meal]} · {day(r.date)} · {r.time}
                  </span>
                }
                actions={<StatusBadge status={r.status} />}
              >
                <p className="text-sm">
                  <strong>{r.name}</strong> · {r.guests} guest{r.guests === 1 ? "" : "s"} ·{" "}
                  <a className="underline" href={`tel:${r.phone.replace(/\s/g, "")}`}>
                    {r.phone}
                  </a>
                  {r.email && (
                    <>
                      {" "}
                      ·{" "}
                      <a className="underline" href={`mailto:${r.email}`}>
                        {r.email}
                      </a>
                    </>
                  )}
                </p>
                {r.notes && <p className="bg-wash rounded p-2 text-sm">{r.notes}</p>}
                <div className="flex flex-wrap gap-2">
                  {r.status !== "CONFIRMED" && (
                    <Button
                      size="sm"
                      variant="solid"
                      onClick={() => {
                        update.mutate({ id: r.id, body: { status: "CONFIRMED" } });
                      }}
                    >
                      Confirm
                    </Button>
                  )}
                  {r.status === "REQUESTED" && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        update.mutate({ id: r.id, body: { status: "DECLINED" } });
                      }}
                    >
                      Decline
                    </Button>
                  )}
                  {r.status === "CONFIRMED" && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        update.mutate({ id: r.id, body: { status: "CANCELLED" } });
                      }}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
                <Notes
                  initial={r.staffNotes}
                  onSave={(staffNotes) => {
                    update.mutate({ id: r.id, body: { staffNotes } });
                  }}
                />
                <p className="text-cloud-slate text-xs">
                  Received {dateTime(r.createdAt)} · {r.locale === "ne" ? "Nepali" : "English"}
                </p>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <LoadMore hasMore={q.hasNextPage} loading={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()} />
    </div>
  );
}

function Events() {
  const url = useUrlParams();
  const qc = useQueryClient();
  const status = (url.get("status") || undefined) as (typeof EVENTS)[number] | undefined;
  const q = useInfiniteQuery({
    queryKey: ["inquiries", status],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      call(
        adminApi().GET("/v1/admin/inquiries", {
          params: { query: { limit: 30, ...(status ? { status } : {}), ...(pageParam ? { cursor: pageParam } : {}) } },
        }),
      ),
    getNextPageParam: (l) => l.nextCursor ?? undefined,
  });
  const update = useMutation({
    mutationFn: (v: { id: string; body: S["EventInquiryUpdate"] }) =>
      call(adminApi().PATCH("/v1/admin/inquiries/{id}", { params: { path: { id: v.id } }, body: v.body })),
    onSuccess: (r) => {
      toast.success(`Enquiry from ${r.name} — ${r.status.toLowerCase()}`);
      void qc.invalidateQueries({ queryKey: ["inquiries"] });
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const rows = q.data?.pages.flatMap((p) => p.data) ?? [];
  return (
    <div className="flex flex-col gap-4 pt-4">
      <FilterSelect
        label="Stage"
        value={url.get("status")}
        onChange={(v) => {
          url.set({ status: v });
        }}
        options={[{ value: "", label: "All" }, ...EVENTS.map((s) => ({ value: s, label: s.toLowerCase() }))]}
      />
      {q.isPending ? (
        <Loading />
      ) : q.isError ? (
        <ErrorBox error={q.error} retry={() => void q.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title="No enquiries at this stage." />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {rows.map((r) => (
            <li key={r.id}>
              <Card
                title={
                  <span>
                    {EVENT_TYPE[r.type]} · {r.guests} guests{r.date ? ` · ${day(r.date)}` : ""}
                  </span>
                }
                actions={<StatusBadge status={r.status} />}
              >
                <p className="text-sm">
                  <strong>{r.name}</strong> ·{" "}
                  <a className="underline" href={`tel:${r.phone.replace(/\s/g, "")}`}>
                    {r.phone}
                  </a>{" "}
                  ·{" "}
                  <a className="underline" href={`mailto:${r.email}`}>
                    {r.email}
                  </a>
                </p>
                <p className="bg-wash rounded p-2 text-sm whitespace-pre-line">{r.message}</p>
                <FilterSelect
                  label="Move to stage"
                  value={r.status}
                  onChange={(v) => {
                    update.mutate({ id: r.id, body: { status: v as (typeof EVENTS)[number] } });
                  }}
                  options={EVENTS.map((s) => ({ value: s, label: s.toLowerCase() }))}
                />
                <Notes
                  initial={r.staffNotes}
                  onSave={(staffNotes) => {
                    update.mutate({ id: r.id, body: { staffNotes } });
                  }}
                />
                <p className="text-cloud-slate text-xs">
                  Received {dateTime(r.createdAt)} · {r.locale === "ne" ? "Nepali" : "English"}
                </p>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <LoadMore hasMore={q.hasNextPage} loading={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()} />
    </div>
  );
}
