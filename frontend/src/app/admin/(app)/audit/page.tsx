import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/admin/kit";
import { Audit } from "@/components/admin/pages/people";

export const metadata: Metadata = { title: "Activity log" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Audit />
    </Suspense>
  );
}
