import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/admin/kit";
import { Offers } from "@/components/admin/pages/offers";

export const metadata: Metadata = { title: "Offers & vouchers" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Offers />
    </Suspense>
  );
}
