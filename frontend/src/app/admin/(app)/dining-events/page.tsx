import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/admin/kit";
import { DiningEvents } from "@/components/admin/pages/dining-events";

export const metadata: Metadata = { title: "Dining & events" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <DiningEvents />
    </Suspense>
  );
}
