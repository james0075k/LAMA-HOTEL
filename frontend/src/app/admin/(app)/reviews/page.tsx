import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/admin/kit";
import { Reviews } from "@/components/admin/pages/reviews";

export const metadata: Metadata = { title: "Reviews" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Reviews />
    </Suspense>
  );
}
