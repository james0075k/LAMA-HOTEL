import type { Metadata } from "next";
import { Experiences } from "@/components/admin/pages/experiences";

export const metadata: Metadata = { title: "Experiences" };

export default function Page() {
  return <Experiences />;
}
