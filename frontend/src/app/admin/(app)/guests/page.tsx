import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/admin/kit";
import { Guests } from "@/components/admin/pages/guests";

export const metadata: Metadata = { title: "Guests" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Guests />
    </Suspense>
  );
}
