"use client";

import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Input } from "@/components/ui/input";
import { adminApi, call } from "@/lib/admin/api";
import { addDays, dayShort, npr, todayNepal } from "@/lib/admin/format";
import { AdminPage, Card, ErrorBox, Loading, useUrlParams } from "../kit";

/* Token colours via CSS variables (no raw hex in components). */
const C = {
  bar: "var(--color-terrace)",
  bar2: "var(--color-tea-shade)",
  grid: "var(--color-hairline)",
  text: "var(--color-cloud-slate)",
};

function Kpi({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-card border-hairline bg-surface flex flex-col gap-1 border p-4">
      <span className="text-cloud-slate text-sm">{label}</span>
      <span className="text-tea-shade text-2xl font-medium tabular-nums">{value}</span>
      {hint && <span className="text-cloud-slate text-xs">{hint}</span>}
    </div>
  );
}

export function Reports() {
  const url = useUrlParams();
  const today = todayNepal();
  const from = url.get("from") || `${today.slice(0, 8)}01`;
  const to = url.get("to") || addDays(addDays(`${today.slice(0, 7)}-01`, 32).slice(0, 8) + "01", -1);
  const q = useQuery({
    queryKey: ["report", from, to],
    queryFn: () => call(adminApi().GET("/v1/admin/reports", { params: { query: { from, to } } })),
  });

  return (
    <AdminPage
      title="Reports"
      description="Room revenue is before service charge and VAT, counted on the night stayed. Payments are counted on the day they arrived."
    >
      <div className="flex flex-wrap items-end gap-3">
        {(["from", "to"] as const).map((k) => (
          <div key={k} className="flex flex-col gap-1">
            <label htmlFor={`report-${k}`} className="text-cloud-slate text-xs">
              {k === "from" ? "From" : "To"}
            </label>
            <Input
              id={`report-${k}`}
              type="date"
              className="h-11 w-44"
              value={k === "from" ? from : to}
              onChange={(e) => {
                url.set({ [k]: e.target.value });
              }}
            />
          </div>
        ))}
      </div>
      {q.isPending ? (
        <Loading rows={6} />
      ) : q.isError ? (
        <ErrorBox error={q.error} retry={() => void q.refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi
              label="Occupancy"
              value={`${String(q.data.totals.occupancyPct)}%`}
              hint={`${String(q.data.totals.roomNightsSold)} of ${String(q.data.totals.roomNightsAvailable)} room-nights`}
            />
            <Kpi
              label="Average daily rate (ADR)"
              value={npr(q.data.totals.adrPaisa)}
              hint="Room revenue ÷ room-nights sold"
            />
            <Kpi label="RevPAR" value={npr(q.data.totals.revparPaisa)} hint="Room revenue ÷ room-nights available" />
            <Kpi
              label="Payments received"
              value={npr(q.data.totals.paymentsPaisa)}
              hint={`Refunds ${npr(q.data.totals.refundsPaisa)}`}
            />
          </div>
          <Card title="Rooms sold per night">
            <figure>
              <div className="h-64" aria-hidden>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    accessibilityLayer={false}
                    data={q.data.days.map((d) => ({ ...d, label: dayShort(d.date) }))}
                  >
                    <CartesianGrid stroke={C.grid} vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: C.text, fontSize: 11 }} interval="preserveStartEnd" />
                    <YAxis allowDecimals={false} tick={{ fill: C.text, fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="occupied" name="Rooms sold" fill={C.bar} radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <figcaption className="sr-only">
                Rooms sold per night from {dayShort(from)} to {dayShort(to)}; the table below lists the numbers.
              </figcaption>
            </figure>
            <details>
              <summary className="text-tea-shade min-h-11 cursor-pointer content-center text-sm">
                Show the numbers
              </summary>
              <div className="overflow-x-auto" role="region" aria-label="Nightly figures" tabIndex={0}>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-start">
                      <th scope="col" className="py-1 text-start">
                        Night
                      </th>
                      <th scope="col" className="text-end">
                        Rooms sold
                      </th>
                      <th scope="col" className="text-end">
                        Room revenue
                      </th>
                      <th scope="col" className="text-end">
                        Payments
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {q.data.days.map((d) => (
                      <tr key={d.date} className="border-hairline border-t">
                        <td className="py-1">{dayShort(d.date)}</td>
                        <td className="text-end tabular-nums">
                          {d.occupied}/{d.total}
                        </td>
                        <td className="text-end tabular-nums">{npr(d.roomRevenuePaisa)}</td>
                        <td className="text-end tabular-nums">{npr(d.paymentsPaisa)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </Card>
          <Card title="Where bookings came from">
            {q.data.sources.length === 0 ? (
              <p className="text-cloud-slate text-sm">No bookings made in this period.</p>
            ) : (
              <ul className="flex flex-col gap-2 text-sm">
                {q.data.sources.map((s) => {
                  const pct = q.data.totals.bookings ? Math.round((s.bookings / q.data.totals.bookings) * 100) : 0;
                  return (
                    <li key={s.source} className="grid grid-cols-[7rem_1fr_4rem] items-center gap-3">
                      <span>{s.source}</span>
                      <span className="bg-wash h-3 overflow-hidden rounded">
                        <span className="bg-tea-shade block h-full" style={{ width: `${String(pct)}%` }} />
                      </span>
                      <span className="text-end tabular-nums">
                        {s.bookings} ({pct}%)
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </>
      )}
    </AdminPage>
  );
}
