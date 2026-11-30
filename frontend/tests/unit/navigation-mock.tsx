import type { AnchorHTMLAttributes } from "react";
import { vi } from "vitest";

/** Stand-in for "@/i18n/navigation" (no Next router in jsdom). Tests set `pathname.current`. */
export const pathname = { current: "/" };

type MockLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; locale?: string };

export const navigationMock = {
  Link: ({ href, locale: _locale, children, ...rest }: MockLinkProps) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
  usePathname: () => pathname.current,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  redirect: vi.fn(),
  getPathname: vi.fn(),
};
