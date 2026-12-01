import type { Metadata } from "next";
import { Dashboard } from "@/components/admin/pages/dashboard";

export const metadata: Metadata = { title: "Today" };

export default function Page() {
  return <Dashboard />;
}
