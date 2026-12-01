import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/admin/kit";
import { BookingsList } from "@/components/admin/pages/bookings";

export const metadata: Metadata = { title: "Bookings" };

export default function Page() {
  return (
    <Suspense fallback={<Loading rows={8} />}>
      <BookingsList />
    </Suspense>
  );
}
