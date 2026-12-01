import type { Metadata } from "next";
import { GuestDetail } from "@/components/admin/pages/guests";

export const metadata: Metadata = { title: "Guest" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <GuestDetail id={id} />;
}
