"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { buttonVariants } from "@/components/ui/button";
import { adminApi, call, type S } from "@/lib/admin/api";
import { bs, dayShort, npr, time } from "@/lib/admin/format";
import { AdminPage, Card, EmptyState, ErrorBox, Loading, StatusBadge } from "../kit";
import { homeFor, useMe } from "../shell";

type Row = S["AdminDashboard"]["arrivals"][number];

function GuestList({ rows, empty }: { rows: Row[]; empty: string }) {
  if (rows.length === 0) return <p className="text-cloud-slate text-sm">{empty}</p>;
  return (
    <ul className="divide-hairline flex flex-col divide-y">
      {rows.map((r) => (
        <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
          <Link
            href={`/admin/bookings/${r.id}`}
            className="text-tea-shade font-medium underline-offset-4 hover:underline"
          >
            {r.guest}
          </Link>
          <span className="text-cloud-slate text-sm">
            {r.rooms.length ? `Room ${r.rooms.join(", ")}` : "No room assigned"} · {r.ref}
          </span>
          <span className="flex items-center gap-2">
            {r.balancePaisa > 0 && <span className="text-rhododendron text-sm">Owes {npr(r.balancePaisa)}</span>}
            <StatusBadge status={r.status} />
          </span>
        </li>
      ))}
    </ul>
  );
}

function Stat({ label, value, href }: { label: string; value: string | number; href?: string }) {
  const body = (
    <>
      <span className="text-cloud-slate text-sm">{label}</span>
      <span className="text-tea-shade text-2xl font-medium tabular-nums">{value}</span>
    </>
  );
  return href ? (
    <Link
      href={href}
      className="rounded-card border-hairline bg-surface hover:border-terrace flex flex-col gap-1 border p-4"
    >
      {body}
    </Link>
  ) : (
    <div className="rounded-card border-hairline bg-surface flex flex-col gap-1 border p-4">{body}</div>
  );
}

export function Dashboard() {
  const me = useMe();
  const router = useRouter();
  const canToday = me.can("reports:today");
  useEffect(() => {
    if (!canToday) router.replace(homeFor(me));
  }, [canToday, me, router]);

  const q = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => call(adminApi().GET("/v1/admin/dashboard")),
    enabled: canToday,
    refetchInterval: 60_000,
  });
  if (!canToday) return null;
  if (q.isPending) return <Loading rows={6} />;
  if (q.isError) return <ErrorBox error={q.error} retry={() => void q.refetch()} />;
  const d = q.data;

  return (
    <AdminPage
      title="Today"
      description={`${dayShort(d.today)} · ${bs(d.today)} (BS)`}
      actions={
        me.can("bookings:manage") && (
          <Link href="/admin/bookings/new" className={buttonVariants({ variant: "primary", size: "sm" })}>
            New booking
          </Link>
        )
      }
    >
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Arriving today" value={d.arrivals.length} />
        <Stat label="Leaving today" value={d.departures.length} />
        <Stat label="In house" value={`${String(d.inHouse)} / ${String(d.roomsTotal)} rooms`} />
        {d.needsAttention > 0 ? (
          <Stat label="Need attention" value={d.needsAttention} href="/admin/bookings?status=NEEDS_ATTENTION" />
        ) : (
          <Stat label="Need attention" value="None" />
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Arrivals">
          <GuestList rows={d.arrivals} empty="No arrivals today." />
        </Card>
        <Card title="Departures">
          <GuestList rows={d.departures} empty="No departures today." />
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Experiences today">
          {d.experiencesToday.length === 0 ? (
            <p className="text-cloud-slate text-sm">Nothing booked today.</p>
          ) : (
            <ul className="flex flex-col gap-2 text-sm">
              {d.experiencesToday.map((e) => (
                <li key={`${e.name}-${e.startsAt}`} className="flex justify-between gap-2">
                  <span>
                    {time(e.startsAt)} · {e.name}
                  </span>
                  <span className="text-cloud-slate tabular-nums">
                    {e.booked}/{e.capacity}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="To follow up">
          <ul className="flex flex-col gap-2 text-sm">
            {me.can("inquiries:manage") && (
              <li>
                <Link className="underline-offset-4 hover:underline" href="/admin/dining-events?tab=events&status=NEW">
                  {d.newInquiries} new event enquiries
                </Link>
              </li>
            )}
            {me.can("dining:manage") && (
              <li>
                <Link className="underline-offset-4 hover:underline" href="/admin/dining-events?status=REQUESTED">
                  {d.diningRequests} table requests to confirm
                </Link>
              </li>
            )}
            {me.can("bookings:refund") && (
              <li>
                <Link className="underline-offset-4 hover:underline" href="/admin/bookings?status=CANCELLED">
                  {d.pendingRefunds} refunds to send
                </Link>
              </li>
            )}
          </ul>
        </Card>
        {d.money ? (
          <Card title="This month">
            <p className="flex flex-col">
              <span className="text-cloud-slate text-sm">Payments received (after refunds)</span>
              <span className="text-tea-shade text-2xl font-medium tabular-nums">{npr(d.money.revenueMtdPaisa)}</span>
            </p>
            <p className="text-sm">{d.money.bookingsMtd} bookings made</p>
            <div>
              <p className="text-cloud-slate mb-2 text-sm">Rooms sold, next 7 nights</p>
              <ul className="flex items-end gap-1.5" aria-label="Occupancy for the next 7 nights">
                {d.money.occupancyNext7.map((o) => {
                  const pct = o.total ? Math.round((o.occupied / o.total) * 100) : 0;
                  return (
                    <li key={o.date} className="flex flex-1 flex-col items-center gap-1">
                      <span className="bg-wash relative h-20 w-full overflow-hidden rounded">
                        <span
                          className="bg-terrace absolute inset-x-0 bottom-0"
                          style={{ height: `${String(pct)}%` }}
                        />
                      </span>
                      <span className="text-cloud-slate text-[0.7rem]">{dayShort(o.date).split(" ")[0]}</span>
                      <span className="sr-only">
                        {dayShort(o.date)}: {o.occupied} of {o.total} rooms ({pct}%)
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </Card>
        ) : (
          <Card title="Rooms">
            <EmptyState title="Revenue figures are for managers." />
          </Card>
        )}
      </div>
    </AdminPage>
  );
}
