import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/admin/kit";
import { Reports } from "@/components/admin/pages/reports";

export const metadata: Metadata = { title: "Reports" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Reports />
    </Suspense>
  );
}
