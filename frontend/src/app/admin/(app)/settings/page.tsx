import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/admin/kit";
import { SettingsPage } from "@/components/admin/pages/people";

export const metadata: Metadata = { title: "Settings" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <SettingsPage />
    </Suspense>
  );
}
