import type { ReactNode } from "react";
import { AdminProviders } from "@/components/admin/shell";

/** Signed-in area: shell (navigation by role), session handling, toasts. */
export default function AdminAppLayout({ children }: { children: ReactNode }) {
  return <AdminProviders withShell>{children}</AdminProviders>;
}
