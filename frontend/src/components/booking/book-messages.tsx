import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import type { ReactNode } from "react";
import { CLIENT_NAMESPACES, pickMessages } from "@/lib/messages";

/**
 * Page-level provider for the booking pages: the site-wide client messages plus the "book" namespace. A nested
 * provider replaces (doesn't merge) its parent's messages, so the common namespaces are included again.
 */
export async function BookMessages({ children }: { children: ReactNode }) {
  const messages = pickMessages(await getMessages(), [...CLIENT_NAMESPACES, "book"]);
  return <NextIntlClientProvider messages={messages}>{children}</NextIntlClientProvider>;
}
