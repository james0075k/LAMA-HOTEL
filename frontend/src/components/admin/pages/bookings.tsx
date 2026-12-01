"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { adminApi, call, type S } from "@/lib/admin/api";
import { dayShort, npr, STATUS_LABEL } from "@/lib/admin/format";
import { columnsFor, DataTable } from "../data-table";
import { AdminPage, EmptyState, ErrorBox, FilterSelect, LoadMore, Loading, StatusBadge, useUrlParams } from "../kit";

type Row = S["AdminBookingRow"];
const col = columnsFor<Row>();

const columns = col.columns([
  col.accessor("ref", { header: "Booking", cell: (c) => <span className="font-mono">{c.getValue()}</span> }),
  col.display({
    id: "guest",
    header: "Guest",
    cell: (c) => (
      <span className="flex flex-col">
        <span>{c.row.original.guest?.name ?? "—"}</span>
        <span className="text-cloud-slate text-xs">
          {c.row.original.guest?.phone ?? c.row.original.guest?.email ?? ""}
        </span>
      </span>
    ),
  }),
  col.display({
    id: "stay",
    header: "Stay",
    cell: (c) => {
      const r = c.row.original;
      return r.nights > 0 ? (
        <span className="whitespace-nowrap">
          {dayShort(r.checkIn)} → {dayShort(r.checkOut)}
          <span className="text-cloud-slate block text-xs">
            {r.nights} night{r.nights === 1 ? "" : "s"} · {r.roomType}
          </span>
        </span>
      ) : (
        <span className="text-cloud-slate">Experiences only · {dayShort(r.checkIn)}</span>
      );
    },
  }),
  col.accessor("rooms", { header: "Room", cell: (c) => c.getValue().join(", ") || "—" }),
  col.accessor("status", { header: "Status", cell: (c) => <StatusBadge status={c.getValue()} /> }),
  col.display({
    id: "money",
    header: "Total",
    cell: (c) => {
      const r = c.row.original;
      return (
        <span className="whitespace-nowrap tabular-nums">
          {npr(r.totalPaisa)}
          {r.balancePaisa > 0 && <span className="text-rhododendron block text-xs">Owes {npr(r.balancePaisa)}</span>}
        </span>
      );
    },
  }),
  col.accessor("source", { header: "Source" }),
]);

const STATUSES = [
  "CONFIRMED",
  "CHECKED_IN",
  "CHECKED_OUT",
  "PENDING_PAYMENT",
  "NEEDS_ATTENTION",
  "CANCELLED",
  "NO_SHOW",
  "HOLD",
  "EXPIRED",
] as const;
const SOURCES = ["direct", "walk-in", "phone", "email", "ota", "other"] as const;

export function BookingsList() {
  const router = useRouter();
  const url = useUrlParams();
  const [search, setSearch] = useState(url.get("q"));
  // Search as you type, without a request per key.
  useEffect(() => {
    const id = setTimeout(() => {
      if (search !== url.get("q")) url.set({ q: search });
    }, 350);
    return () => {
      clearTimeout(id);
    };
  }, [search, url]);

  const filters = {
    q: url.get("q") || undefined,
    status: (url.get("status") || undefined) as (typeof STATUSES)[number] | undefined,
    source: (url.get("source") || undefined) as (typeof SOURCES)[number] | undefined,
    from: url.get("from") || undefined,
    to: url.get("to") || undefined,
  };
  const q = useInfiniteQuery({
    queryKey: ["bookings", filters],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      call(
        adminApi().GET("/v1/admin/bookings", {
          params: { query: { ...filters, limit: 30, ...(pageParam ? { cursor: pageParam } : {}) } },
        }),
      ),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const rows = q.data?.pages.flatMap((p) => p.data) ?? [];
  const csv = new URLSearchParams(Object.entries(filters).flatMap(([k, v]) => (v ? [[k, v]] : []))).toString();

  return (
    <AdminPage
      title="Bookings"
      description="Search by reference, guest name, email or phone. Cancelled and abandoned bookings show when you filter for them."
      actions={
        <>
          <a
            href={`/v1/admin/bookings/export.csv${csv ? `?${csv}` : ""}`}
            className={buttonVariants({ variant: "secondary", size: "sm" })}
            download
          >
            <Download aria-hidden className="size-4" />
            Export CSV
          </a>
          <Link href="/admin/bookings/new" className={buttonVariants({ variant: "primary", size: "sm" })}>
            New booking
          </Link>
        </>
      }
    >
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex min-w-56 flex-1 flex-col gap-1">
          <label htmlFor="booking-search" className="text-cloud-slate text-xs">
            Search
          </label>
          <Input
            id="booking-search"
            type="search"
            placeholder="YLM-…, name, email, phone"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
            }}
          />
        </div>
        <FilterSelect
          label="Status"
          value={url.get("status")}
          onChange={(v) => {
            url.set({ status: v });
          }}
          options={[
            { value: "", label: "Active (default)" },
            ...STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] ?? s })),
          ]}
        />
        <FilterSelect
          label="Source"
          value={url.get("source")}
          onChange={(v) => {
            url.set({ source: v });
          }}
          options={[{ value: "", label: "All" }, ...SOURCES.map((s) => ({ value: s, label: s }))]}
        />
        {(["from", "to"] as const).map((k) => (
          <div key={k} className="flex flex-col gap-1">
            <label htmlFor={`booking-${k}`} className="text-cloud-slate text-xs">
              {k === "from" ? "Staying from" : "Staying until"}
            </label>
            <Input
              id={`booking-${k}`}
              type="date"
              className="h-11 w-40"
              value={url.get(k)}
              onChange={(e) => {
                url.set({ [k]: e.target.value });
              }}
            />
          </div>
        ))}
      </div>

      {q.isPending ? (
        <Loading rows={8} />
      ) : q.isError ? (
        <ErrorBox error={q.error} retry={() => void q.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No bookings match these filters."
          action={
            <Link href="/admin/bookings/new" className={buttonVariants({ variant: "secondary", size: "sm" })}>
              Make a booking
            </Link>
          }
        />
      ) : (
        <>
          <DataTable
            label="Bookings"
            columns={columns}
            data={rows}
            onRowClick={(r) => {
              router.push(`/admin/bookings/${r.id}`);
            }}
            rowLabel={(r) => `Open booking ${r.ref}`}
          />
          <LoadMore hasMore={q.hasNextPage} loading={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()} />
        </>
      )}
    </AdminPage>
  );
}
