import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/admin/kit";
import { Rates } from "@/components/admin/pages/rates";

export const metadata: Metadata = { title: "Rates" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Rates />
    </Suspense>
  );
}
