import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@/styles/globals.css";

// Admin is English-only, never indexed, and gets auth-guarded in Phase 6 (yolmo-admin-dashboard skill).
export const metadata: Metadata = {
  title: { default: "Admin · Yolmo Hotel", template: "%s · Admin · Yolmo Hotel" },
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh antialiased">
        <main id="main">{children}</main>
      </body>
    </html>
  );
}
