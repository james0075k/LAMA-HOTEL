import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/admin/kit";
import { RoomCalendar } from "@/components/admin/pages/calendar";

export const metadata: Metadata = { title: "Room calendar" };

export default function Page() {
  return (
    <Suspense fallback={<Loading rows={8} />}>
      <RoomCalendar />
    </Suspense>
  );
}
