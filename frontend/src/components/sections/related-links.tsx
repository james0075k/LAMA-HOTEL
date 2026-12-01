import { ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

type PageKey =
  | "rooms"
  | "experiences"
  | "teaLounge"
  | "dining"
  | "privateDiningEvents"
  | "magicOfIlam"
  | "gettingHere"
  | "faq"
  | "journal"
  | "about"
  | "contact";

const HREF: Record<PageKey, string> = {
  rooms: "/rooms",
  experiences: "/experiences",
  teaLounge: "/tea-lounge",
  dining: "/dining",
  privateDiningEvents: "/private-dining-events",
  magicOfIlam: "/magic-of-ilam",
  gettingHere: "/getting-here",
  faq: "/faq",
  journal: "/journal",
  about: "/about",
  contact: "/contact",
};

/** Internal links with descriptive anchors (SEO skill: 3+ related pages per page). Page names come from messages. */
export async function RelatedLinks({ pages }: { pages: PageKey[] }) {
  const p = await getTranslations("pages");
  const c = await getTranslations("common");
  return (
    <nav aria-labelledby="related-links" className="container-site pb-(--section-y)">
      <h2 id="related-links" className="text-h3 mb-6">
        {c("planTitle")}
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {pages.map((k) => (
          <li key={k}>
            <Link
              href={HREF[k]}
              className="rounded-card border-hairline bg-surface hover:border-terrace text-tea-shade flex min-h-14 items-center justify-between gap-3 border px-5 py-4 font-medium transition-colors"
            >
              {p(k)}
              <ArrowRight aria-hidden className="size-4 shrink-0" strokeWidth={1.5} />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
