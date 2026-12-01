import type { ReactNode } from "react";
import { PageTransition } from "@/components/motion/page-transition";

/** Re-mounts on every navigation → 200 ms mist crossfade between pages. */
export default function SiteTemplate({ children }: { children: ReactNode }) {
  return <PageTransition>{children}</PageTransition>;
}
