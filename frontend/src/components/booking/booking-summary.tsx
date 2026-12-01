"use client";

import { useTranslations } from "next-intl";
import type { BookingView } from "@/lib/booking/api";
import { cn } from "@/lib/utils";
import { PriceLines, useDateFormat } from "./booking-ui";

/** What the guest is about to pay for (server-computed lines). */
export function BookingSummary({ v, className }: { v: BookingView; className?: string }) {
  const t = useTranslations("book");
  const m = useTranslations("book.manage");
  const b = useTranslations("booking");
  const date = useDateFormat();
  return (
    <aside
      aria-labelledby="summary-title"
      className={cn("rounded-card border-hairline bg-surface flex flex-col gap-4 border p-5", className)}
    >
      <h2 id="summary-title" className="text-h4">
        {t("summary.title")}
      </h2>
      <dl className="flex flex-col gap-2 text-sm">
        {v.stay && (
          <>
            <div>
              <dt className="sr-only">{m("room")}</dt>
              <dd className="text-tea-shade font-medium">
                {v.stay.roomType.name}
                {v.stay.rooms > 1 ? ` × ${String(v.stay.rooms)}` : ""}
              </dd>
              <dd className="text-cloud-slate">{v.stay.ratePlan.name}</dd>
            </div>
            <div>
              <dt className="sr-only">{m("dates")}</dt>
              <dd>
                {date.day(v.checkIn)} – {date.day(v.checkOut)} · {t("nights", { n: v.nights })}
              </dd>
              <dd className="text-cloud-slate">{b("guestsSummary", { adults: v.adults, children: v.children })}</dd>
            </div>
          </>
        )}
        {v.experiences.length > 0 && (
          <div>
            <dt className="text-cloud-slate">{m("experiences")}</dt>
            {v.experiences.map((e) => (
              <dd key={`${e.slug}-${e.startsAt}`}>
                {e.name} · {date.dateTime(e.startsAt)} · {b("guestsSummary", { adults: e.guests, children: 0 })}
              </dd>
            ))}
          </div>
        )}
      </dl>
      <PriceLines price={v.price} rooms={v.stay?.rooms ?? 0} nights={v.nights} />
    </aside>
  );
}
