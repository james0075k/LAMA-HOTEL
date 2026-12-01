import type { Metadata } from "next";
import { Rooms } from "@/components/admin/pages/rooms";

export const metadata: Metadata = { title: "Rooms" };

export default function Page() {
  return <Rooms />;
}
