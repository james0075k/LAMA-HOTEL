import type { Metadata } from "next";
import { NewBooking } from "@/components/admin/pages/booking-new";

export const metadata: Metadata = { title: "New booking" };

export default function Page() {
  return <NewBooking />;
}
