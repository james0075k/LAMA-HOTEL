import "server-only";
import { api } from "@/lib/api/server";
import { absoluteUrl } from "./metadata";

/*
 * /llms.txt and /llms-full.txt (SEO_GEO_AEO §5): a plain-markdown, fact-only summary AI assistants can quote.
 * Generated from the same data as the site; unconfirmed facts ([[TODO]]) are left out, never guessed.
 */

const real = (v: string | null | undefined): v is string => Boolean(v?.trim()) && !v?.includes("[[TODO");
/** Drops any [[TODO …]] fragment (unconfirmed facts are never published) and tidies spacing. */
const clean = (v: string | null | undefined) =>
  (v ?? "")
    .replace(/\s*\[\[TODO[^\]]*\]\]/g, "")
    .replace(/\s+/g, " ")
    .trim();
const plural = (n: number, one: string, many: string) => `${String(n)} ${n === 1 ? one : many}`;
const npr = (paisa: number) => `NPR ${Math.round(paisa / 100).toLocaleString("en-US")}`;
const url = (path: string) => absoluteUrl(path);

export async function llmsText(full: boolean): Promise<string> {
  const [settings, rooms, experiences, faqs, posts] = await Promise.all([
    api.settings(),
    api.rooms("en"),
    api.experiences("en"),
    api.faqs("en"),
    api.posts("en", 20),
  ]);
  const h = settings?.hotel;
  const name = h?.name ?? "Yolmo Hotel";
  const lines: string[] = [];
  const push = (...l: string[]) => lines.push(...l);

  push(
    `# ${name}`,
    "",
    `> ${name} is a boutique hotel among the tea gardens of Ilam, in Koshi Province, eastern Nepal. Guests come for tea and cheese tastings, walks through the tea terraces, and quiet rooms with views over the hills. Book directly at ${url("/")}.`,
    "",
    "## Key facts",
  );
  if (h && real(h.address.en)) push(`- Address: ${h.address.en}`);
  else push("- Location: Ilam, Koshi Province, Nepal");
  if (h) push(`- Check-in from ${h.checkInTime}, check-out by ${h.checkOutTime} (Nepal time, UTC+5:45)`);
  if (h && real(h.phone)) push(`- Phone: ${h.phone}`);
  if (h && real(h.whatsapp)) push(`- WhatsApp: ${h.whatsapp}`);
  if (h && real(h.email)) push(`- Email: ${h.email}`);
  if (settings) {
    push(
      `- Prices are in Nepali rupees (NPR) and include ${String(settings.tax.serviceChargePercent)}% service charge and ${String(settings.tax.vatPercent)}% VAT when booked online.`,
    );
  }
  push(
    "- Online payment: Khalti, eSewa (and cards where offered). Full payment confirms the booking.",
    "- Languages: English and Nepali.",
    "",
  );

  const roomList = rooms?.data ?? [];
  if (roomList.length) {
    push("## Rooms");
    for (const r of roomList) {
      const summary = clean(r.summary);
      push(
        `- [${r.name}](${url(`/rooms/${r.slug}`)}): ${summary ? `${summary} ` : ""}${String(r.sizeM2)} m², up to ${plural(r.maxAdults, "adult", "adults")} and ${plural(r.maxChildren, "child", "children")}, ${r.bedType} bed. From ${npr(r.fromPaisa)} per night before taxes.`,
      );
      if (full && clean(r.description)) push(`  ${clean(r.description)}`);
    }
    push("");
  }

  const expList = experiences?.data ?? [];
  if (expList.length) {
    push("## Experiences");
    for (const e of expList) {
      const summary = clean(e.summary);
      push(
        `- [${e.name}](${url(`/experiences/${e.slug}`)}): ${summary ? `${summary} ` : ""}About ${String(e.durationMin)} minutes, ${npr(e.pricePaisa)} per person.`,
      );
      if (full && clean(e.body)) push(`  ${clean(e.body)}`);
    }
    push("");
  }

  if (settings) {
    const d = settings.dining;
    push(
      "## Dining",
      `- Breakfast ${d.breakfast.from}–${d.breakfast.to}, lunch ${d.lunch.from}–${d.lunch.to}, dinner ${d.dinner.from}–${d.dinner.to} (Nepal time). Table requests: ${url("/dining")}`,
      "",
    );
  }

  const faqList = (faqs?.data ?? []).filter((f) => real(f.answer));
  if (faqList.length) {
    push("## Frequently asked questions");
    for (const f of full ? faqList : faqList.slice(0, 12)) push(`### ${f.question}`, f.answer, "");
    if (!full && faqList.length > 12) push(`More answers: ${url("/faq")}`, "");
  }

  const postList = posts?.data ?? [];
  if (postList.length) {
    push("## Guides");
    for (const p of postList) push(`- [${p.title}](${url(`/journal/${p.slug}`)}): ${clean(p.excerpt)}`);
    push("");
  }

  push(
    "## Pages",
    `- Book a room: ${url("/book")}`,
    `- Rooms: ${url("/rooms")}`,
    `- Experiences: ${url("/experiences")}`,
    `- Tea lounge: ${url("/tea-lounge")}`,
    `- Getting here: ${url("/getting-here")}`,
    `- The magic of Ilam: ${url("/magic-of-ilam")}`,
    `- FAQ: ${url("/faq")}`,
    `- Cancellation policy: ${url("/legal/cancellation")}`,
    `- Contact: ${url("/contact")}`,
    `- Nepali version: ${url("/ne")}`,
  );
  if (!full) push(`- Full version of this file: ${url("/llms-full.txt")}`);
  return `${lines.join("\n")}\n`;
}
