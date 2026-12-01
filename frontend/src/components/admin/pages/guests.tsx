"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { adminApi, call, type S } from "@/lib/admin/api";
import { day, npr } from "@/lib/admin/format";
import { columnsFor, DataTable } from "../data-table";
import { AdminPage, Card, EmptyState, ErrorBox, LoadMore, Loading, StatusBadge, useUrlParams } from "../kit";

type Row = S["AdminGuestRow"];
const col = columnsFor<Row>();
const columns = col.columns([
  col.accessor("name", { header: "Guest" }),
  col.display({
    id: "contact",
    header: "Contact",
    cell: (c) => (
      <span className="flex flex-col">
        <span>{c.row.original.phone ?? "—"}</span>
        <span className="text-cloud-slate text-xs">{c.row.original.email}</span>
      </span>
    ),
  }),
  col.accessor("country", { header: "Country", cell: (c) => c.getValue() ?? "—" }),
  col.accessor("bookings", { header: "Stays" }),
  col.accessor("lastStay", {
    header: "Last stay",
    cell: (c) => {
      const v = c.getValue();
      return v ? day(v) : "—";
    },
  }),
  col.accessor("marketingOptIn", { header: "News", cell: (c) => (c.getValue() ? "Yes" : "No") }),
]);

export function Guests() {
  const url = useUrlParams();
  const router = useRouter();
  const [search, setSearch] = useState(url.get("q"));
  useEffect(() => {
    const id = setTimeout(() => {
      if (search !== url.get("q")) url.set({ q: search });
    }, 350);
    return () => {
      clearTimeout(id);
    };
  }, [search, url]);
  const qv = url.get("q") || undefined;
  const q = useInfiniteQuery({
    queryKey: ["guests", qv],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      call(
        adminApi().GET("/v1/admin/guests", {
          params: { query: { limit: 30, ...(qv ? { q: qv } : {}), ...(pageParam ? { cursor: pageParam } : {}) } },
        }),
      ),
    getNextPageParam: (l) => l.nextCursor ?? undefined,
  });
  const rows = q.data?.pages.flatMap((p) => p.data) ?? [];
  return (
    <AdminPage title="Guests" description="Everyone who has booked. Search by name, email or phone.">
      <div className="flex max-w-md flex-col gap-1">
        <label htmlFor="guest-search" className="text-cloud-slate text-xs">
          Search
        </label>
        <Input
          id="guest-search"
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
          }}
        />
      </div>
      {q.isPending ? (
        <Loading />
      ) : q.isError ? (
        <ErrorBox error={q.error} retry={() => void q.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title="No guests found." />
      ) : (
        <>
          <DataTable
            label="Guests"
            columns={columns}
            data={rows}
            onRowClick={(r) => {
              router.push(`/admin/guests/${r.id}`);
            }}
            rowLabel={(r) => `Open ${r.name}`}
          />
          <LoadMore hasMore={q.hasNextPage} loading={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()} />
        </>
      )}
    </AdminPage>
  );
}

export function GuestDetail({ id }: { id: string }) {
  const q = useQuery({
    queryKey: ["guest", id],
    queryFn: () => call(adminApi().GET("/v1/admin/guests/{id}", { params: { path: { id } } })),
  });
  if (q.isPending) return <Loading />;
  if (q.isError) return <ErrorBox error={q.error} retry={() => void q.refetch()} />;
  const g = q.data;
  return (
    <AdminPage title={g.name} description={[g.phone, g.email, g.country].filter(Boolean).join(" · ")}>
      <Card title={`Stays (${String(g.bookings)})`}>
        <ul className="divide-hairline flex flex-col divide-y text-sm">
          {g.history.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <Link href={`/admin/bookings/${b.id}`} className="font-mono underline-offset-4 hover:underline">
                {b.ref}
              </Link>
              <span>
                {day(b.checkIn)} → {day(b.checkOut)}
              </span>
              <span className="tabular-nums">{npr(b.totalPaisa)}</span>
              <StatusBadge status={b.status} />
            </li>
          ))}
        </ul>
      </Card>
    </AdminPage>
  );
}
