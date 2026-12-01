import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/admin/kit";
import { MediaLibrary } from "@/components/admin/pages/media";

export const metadata: Metadata = { title: "Photos" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <MediaLibrary />
    </Suspense>
  );
}
