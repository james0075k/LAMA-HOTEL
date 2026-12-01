import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import en from "../../../messages/en.json";
import { fontVariables } from "@/lib/fonts";
import "@/styles/globals.css";

// Admin is English-only, never indexed, never cached by search engines; auth is enforced by the API on every call.
export const metadata: Metadata = {
  title: { default: "Admin · Yolmo Hotel", template: "%s · Admin · Yolmo Hotel" },
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

// Shared UI components (dialogs, selects, date pickers) read a few common English strings.
const messages = { ui: en.ui, forms: en.forms, booking: en.booking };

export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={fontVariables}>
      <body className="min-h-dvh antialiased">
        <NextIntlClientProvider locale="en" messages={messages} timeZone="Asia/Kathmandu">
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
