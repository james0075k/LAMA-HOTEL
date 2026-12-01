import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/admin/kit";
import { Users } from "@/components/admin/pages/people";

export const metadata: Metadata = { title: "Staff accounts" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Users />
    </Suspense>
  );
}
