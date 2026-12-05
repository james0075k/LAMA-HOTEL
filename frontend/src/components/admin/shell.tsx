"use client";

import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  BedDouble,
  CalendarDays,
  ClipboardList,
  FileText,
  Gift,
  Image,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareQuote,
  Mountain,
  ScrollText,
  Settings,
  ShieldAlert,
  Tags,
  UserCog,
  Users,
  UtensilsCrossed,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { SegmentSlot } from "@/components/layout/segment-slot";
import { Dialog } from "@/components/ui/dialog";
import { Toaster } from "@/components/ui/toast";
import { adminApi, call, toSignIn, type S } from "@/lib/admin/api";
import { cn } from "@/lib/utils";
import { Loading } from "./kit";

export type Me = S["Me"];
export type Permission = Me["permissions"][number];

const MeContext = createContext<Me | null>(null);

export function useMe(): Me & { can: (p: Permission) => boolean } {
  const me = useContext(MeContext);
  if (!me) throw new Error("useMe outside the admin shell");
  return { ...me, can: (p) => me.permissions.includes(p) };
}

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Any of these permissions shows the item. */
  needs: Permission[];
}

export const NAV: NavItem[] = [
  { href: "/admin", label: "Today", icon: LayoutDashboard, needs: ["reports:today"] },
  { href: "/admin/bookings", label: "Bookings", icon: ClipboardList, needs: ["bookings:manage"] },
  { href: "/admin/calendar", label: "Room calendar", icon: CalendarDays, needs: ["bookings:manage"] },
  { href: "/admin/guests", label: "Guests", icon: Users, needs: ["guests:read"] },
  {
    href: "/admin/dining-events",
    label: "Dining & events",
    icon: UtensilsCrossed,
    needs: ["dining:manage", "inquiries:manage"],
  },
  { href: "/admin/rates", label: "Rates", icon: Tags, needs: ["rates:manage"] },
  { href: "/admin/rooms", label: "Rooms", icon: BedDouble, needs: ["rooms:manage"] },
  { href: "/admin/experiences", label: "Experiences", icon: Mountain, needs: ["experiences:manage", "rates:manage"] },
  { href: "/admin/offers", label: "Offers & vouchers", icon: Gift, needs: ["offers:manage"] },
  { href: "/admin/reviews", label: "Reviews", icon: MessageSquareQuote, needs: ["reviews:manage"] },
  { href: "/admin/content", label: "Website content", icon: FileText, needs: ["content:manage"] },
  { href: "/admin/media", label: "Photos", icon: Image, needs: ["media:manage"] },
  { href: "/admin/reports", label: "Reports", icon: BarChart3, needs: ["reports:read"] },
  { href: "/admin/users", label: "Staff accounts", icon: UserCog, needs: ["users:manage"] },
  { href: "/admin/settings", label: "Settings", icon: Settings, needs: ["settings:manage"] },
  { href: "/admin/audit", label: "Activity log", icon: ScrollText, needs: ["audit:read"] },
];

/** The first page a role can open (content editors have no "Today"). */
export function homeFor(me: Me): string {
  return NAV.find((n) => n.needs.some((p) => me.permissions.includes(p)))?.href ?? "/admin/account";
}

const IDLE_WARN_MS = 25 * 60_000;
const IDLE_LOGOUT_MS = 30 * 60_000;

async function signOut() {
  await fetch("/v1/auth/logout", { method: "POST", credentials: "same-origin", headers: csrfHeader() }).catch(
    () => undefined,
  );
  window.location.assign("/admin/login");
}

function csrfHeader(): Record<string, string> {
  const token = /(?:^|;\s*)[^=]*_csrf=([^;]+)/.exec(document.cookie)?.[1];
  return token ? { "x-csrf-token": decodeURIComponent(token) } : {};
}

/** Reception tablets get left open: warn after 25 idle minutes, sign out at 30. */
function IdleGuard() {
  const last = useRef(Date.now());
  const [warn, setWarn] = useState(false);
  useEffect(() => {
    const bump = () => {
      last.current = Date.now();
    };
    const events = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    for (const e of events) window.addEventListener(e, bump, { passive: true });
    const id = window.setInterval(() => {
      const idle = Date.now() - last.current;
      if (idle >= IDLE_LOGOUT_MS) void signOut();
      else if (idle >= IDLE_WARN_MS) setWarn(true);
    }, 15_000);
    return () => {
      for (const e of events) window.removeEventListener(e, bump);
      window.clearInterval(id);
    };
  }, []);
  return (
    <Dialog
      open={warn}
      onOpenChange={setWarn}
      title="Still there?"
      description="For security you'll be signed out in 5 minutes if this screen isn't used."
      footer={
        <>
          <Button variant="ghost" onClick={() => void signOut()}>
            Sign out now
          </Button>
          <Button
            variant="solid"
            onClick={() => {
              last.current = Date.now();
              setWarn(false);
              void fetch("/v1/auth/refresh", { method: "POST", credentials: "same-origin" });
            }}
          >
            Stay signed in
          </Button>
        </>
      }
    />
  );
}

function Nav({ me, onNavigate }: { me: Me; onNavigate?: () => void }) {
  const pathname = usePathname();
  const items = NAV.filter((n) => n.needs.some((p) => me.permissions.includes(p)));
  return (
    <nav aria-label="Admin" className="flex flex-col gap-0.5">
      {items.map((n) => {
        const active = n.href === "/admin" ? pathname === "/admin" : pathname.startsWith(n.href);
        return (
          <Link
            key={n.href}
            href={n.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center gap-3 rounded-[var(--radius-input)] px-3 text-sm transition-colors",
              active ? "bg-tea-shade text-mist" : "text-ink hover:bg-wash",
            )}
          >
            <n.icon aria-hidden className="size-4.5 shrink-0" strokeWidth={1.5} />
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const me = useQuery({
    queryKey: ["me"],
    queryFn: () => call(adminApi().GET("/v1/auth/me")),
    retry: false,
    staleTime: 60_000,
  });
  const [menu, setMenu] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if (me.isError) toSignIn();
  }, [me.isError]);

  if (!me.data) {
    return (
      <div className="mx-auto max-w-5xl p-8">
        <Loading rows={6} />
      </div>
    );
  }
  const user = me.data;
  const needs2fa = (user.role === "OWNER" || user.role === "MANAGER") && !user.twoFactorEnabled;
  const page = NAV.find((n) => (n.href === "/admin" ? pathname === "/admin" : pathname.startsWith(n.href)));
  const allowed = !page || page.needs.some((p) => user.permissions.includes(p));

  return (
    <MeContext.Provider value={user}>
      <a
        href="#admin-main"
        className="bg-first-flush text-on-gold sr-only z-50 rounded px-4 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <div className="bg-mist flex min-h-dvh">
        <aside className="border-hairline bg-surface hidden w-60 shrink-0 flex-col gap-6 border-e p-4 lg:flex">
          <p className="font-display text-tea-shade px-3 text-xl">Yolmo admin</p>
          <Nav me={user} />
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="border-hairline bg-surface sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b px-4">
            <button
              type="button"
              className="hover:bg-wash inline-flex size-11 items-center justify-center rounded-full lg:hidden"
              aria-expanded={menu}
              aria-controls="admin-mobile-nav"
              aria-label={menu ? "Close menu" : "Open menu"}
              onClick={() => {
                setMenu((m) => !m);
              }}
            >
              {menu ? <X aria-hidden className="size-5" /> : <Menu aria-hidden className="size-5" />}
            </button>
            <span className="text-cloud-slate truncate text-sm">
              {user.name} · {user.role.replace("_", " ").toLowerCase()}
            </span>
            <div className="flex items-center gap-1">
              <Link
                href="/admin/account"
                className="text-tea-shade min-h-11 content-center px-3 text-sm underline-offset-4 hover:underline"
              >
                My account
              </Link>
              <Button variant="ghost" size="sm" onClick={() => void signOut()}>
                <LogOut aria-hidden className="size-4" />
                Sign out
              </Button>
            </div>
          </header>
          {menu && (
            <div id="admin-mobile-nav" className="border-hairline bg-surface border-b p-3 lg:hidden">
              <Nav
                me={user}
                onNavigate={() => {
                  setMenu(false);
                }}
              />
            </div>
          )}
          {needs2fa && (
            <p className="bg-first-flush/30 flex flex-wrap items-center gap-2 px-4 py-2 text-sm">
              <ShieldAlert aria-hidden className="size-4" />
              Owners and managers should turn on two-step sign-in.
              <Link href="/admin/account" className="font-medium underline underline-offset-4">
                Set it up now
              </Link>
            </p>
          )}
          <main id="admin-main" className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
            {allowed ? (
              <SegmentSlot>{children}</SegmentSlot>
            ) : (
              <p role="alert">Your role can&apos;t open this page. Ask the owner if you need access.</p>
            )}
          </main>
        </div>
      </div>
      <IdleGuard />
    </MeContext.Provider>
  );
}

export function AdminProviders({ children, withShell }: { children: ReactNode; withShell: boolean }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          // Patchy reception internet: retry reads, keep showing the last data, refetch when the tab comes back.
          queries: { retry: 2, staleTime: 20_000, refetchOnWindowFocus: true },
          mutations: { retry: 0 },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      {withShell ? <Shell>{children}</Shell> : children}
      <Toaster />
    </QueryClientProvider>
  );
}
