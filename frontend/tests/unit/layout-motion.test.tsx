import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LazyMotion, domAnimation } from "motion/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Header } from "@/components/layout/header";
import { StickyBookBar } from "@/components/layout/sticky-book-bar";
import { attachGsapTicker, attachLenis, getLenis, subscribeLenis, tickerState } from "@/components/motion/lenis-ticker";
import { MistReveal, NumberRoll } from "@/components/motion/primitives";
import { ReducedMotionOverride, usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { pathname } from "./navigation-mock";
import { renderIntl } from "./test-utils";

vi.mock("@/i18n/navigation", async () => (await import("./navigation-mock")).navigationMock);

function setScroll(y: number) {
  Object.defineProperty(window, "scrollY", { value: y, configurable: true });
  window.dispatchEvent(new Event("scroll"));
}

beforeEach(() => {
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
    cb(0);
    return 1;
  });
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
  pathname.current = "/";
  setScroll(0);
});

describe("Header", () => {
  // The menu sheet is a lazy chunk the button warms on hover/focus in the browser. Warm it here too: a cold
  // first import (Vitest transforming Radix Dialog) can outlast findByRole's 1 s wait on a busy machine, which
  // made "opens the mobile menu sheet" fail intermittently. The sheet still renders through next/dynamic.
  beforeAll(async () => {
    await import("@/components/layout/mobile-nav-sheet");
  }, 30_000);

  it("is transparent over the hero on overlay routes, solid after scrolling", () => {
    pathname.current = "/styleguide";
    const { container } = renderIntl(<Header />);
    const header = container.querySelector("header");
    expect(header).toHaveClass("bg-transparent");
    act(() => {
      setScroll(100);
    });
    expect(header).not.toHaveClass("bg-transparent");
    expect(header).toHaveClass("text-tea-shade");
  });

  it("is solid from the start on normal pages and marks the current page", () => {
    pathname.current = "/rooms";
    const { container } = renderIntl(<Header />);
    expect(container.querySelector("header")).not.toHaveClass("bg-transparent");
    expect(screen.getByRole("link", { name: "Rooms" })).toHaveAttribute("aria-current", "page");
  });

  it("has a labelled main nav, a check-rates link and a language switch in Nepali", () => {
    renderIntl(<Header />);
    expect(screen.getByRole("navigation", { name: "Main" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Check rates" })).toHaveAttribute("href", "/book");
    const lang = screen.getByRole("link", { name: /नेपाली/ });
    expect(lang).toHaveAttribute("lang", "ne");
  });

  it("opens the mobile menu sheet with every primary link", async () => {
    renderIntl(<Header />);
    const button = screen.getByRole("button", { name: "Open menu" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(button);
    // The sheet is loaded on demand (not in the first-load bundle).
    const dialog = await screen.findByRole("dialog", { name: "Menu" });
    expect(dialog).toHaveTextContent("Magic of Ilam");
    expect(dialog).toHaveTextContent("FAQ");
    expect(button).toHaveAttribute("aria-expanded", "true");
  });

  it("returns focus to the menu button when the sheet closes", async () => {
    renderIntl(<Header />);
    const button = screen.getByRole("button", { name: "Open menu" });
    await userEvent.click(button);
    await screen.findByRole("dialog", { name: "Menu" });
    await userEvent.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(button).toHaveFocus();
  });
});

describe("StickyBookBar", () => {
  it("appears after the first screen and never inside the booking flow", () => {
    pathname.current = "/rooms";
    const { container, unmount } = renderIntl(<StickyBookBar />);
    const bar = container.firstElementChild;
    // Off-screen until the first screen is scrolled past: not focusable, not announced.
    expect(bar).toHaveAttribute("data-state", "hidden");
    expect(bar).toHaveAttribute("inert");
    expect(bar).toHaveAttribute("aria-hidden", "true");
    act(() => {
      setScroll(800);
    });
    expect(bar).toHaveAttribute("data-state", "shown");
    expect(bar).not.toHaveAttribute("inert");
    expect(screen.getByRole("link", { name: "Check rates" })).toHaveAttribute("href", "/book");
    unmount();

    pathname.current = "/book";
    renderIntl(<StickyBookBar />);
    act(() => {
      setScroll(800);
    });
    expect(screen.queryByText("Plan your stay in Ilam")).not.toBeInTheDocument();
  });
});

describe("reduced motion", () => {
  function Probe() {
    return <p>{usePrefersReducedMotion() ? "reduce" : "motion"}</p>;
  }

  it("follows the OS by default and can be overridden (styleguide preview)", () => {
    const { rerender } = render(<Probe />);
    expect(screen.getByText("motion")).toBeInTheDocument();
    rerender(
      <ReducedMotionOverride.Provider value={true}>
        <Probe />
      </ReducedMotionOverride.Provider>,
    );
    expect(screen.getByText("reduce")).toBeInTheDocument();
  });

  it("MistReveal starts visible (never opacity 0) with reduced motion", () => {
    render(
      <ReducedMotionOverride.Provider value={true}>
        <LazyMotion features={domAnimation}>
          <MistReveal>
            <p>Mist in the morning</p>
          </MistReveal>
        </LazyMotion>
      </ReducedMotionOverride.Provider>,
    );
    const wrapper = screen.getByText("Mist in the morning").parentElement;
    expect(wrapper?.getAttribute("style") ?? "").not.toMatch(/opacity:s*0/);
  });

  it("NumberRoll always gives screen readers the final value", () => {
    render(
      <ReducedMotionOverride.Provider value={true}>
        <LazyMotion features={domAnimation}>
          <NumberRoll value={1250} format={(n) => `NPR ${String(n)}`} />
        </LazyMotion>
      </ReducedMotionOverride.Provider>,
    );
    expect(screen.getByText("NPR 1250", { selector: ".sr-only" })).toBeInTheDocument();
  });
});

describe("lenis ticker: exactly one animation loop", () => {
  it("uses rAF alone, hands over to gsap.ticker while a GSAP scene lives, then hands back", () => {
    const lenis = { raf: vi.fn(), on: vi.fn(), off: vi.fn() };
    const ticker = { add: vi.fn(), remove: vi.fn(), lagSmoothing: vi.fn() };
    vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => 7);

    const detachLenis = attachLenis(lenis as never);
    expect(tickerState()).toMatchObject({ raf: true, gsap: false });

    const detachA = attachGsapTicker(ticker, vi.fn());
    const detachB = attachGsapTicker(ticker, vi.fn());
    expect(tickerState()).toEqual({ raf: false, gsap: true, users: 2 });
    expect(ticker.add).toHaveBeenCalledTimes(1);
    expect(ticker.lagSmoothing).toHaveBeenCalledWith(0);

    detachA();
    expect(tickerState().gsap).toBe(true); // second scene still alive
    detachB();
    expect(tickerState()).toEqual({ raf: true, gsap: false, users: 0 });
    expect(ticker.remove).toHaveBeenCalledTimes(1);

    detachLenis();
    expect(tickerState().raf).toBe(false);
  });

  it("wires a GSAP scene's scroll listener to Lenis even when Lenis loads after the scene (deferred Lenis)", () => {
    const ticker = { add: vi.fn(), remove: vi.fn(), lagSmoothing: vi.fn() };
    const onScroll = vi.fn();
    vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => 7);
    const detachScene = attachGsapTicker(ticker, onScroll);
    expect(getLenis()).toBeUndefined();

    const lenis = { raf: vi.fn(), on: vi.fn(), off: vi.fn() };
    const changed = vi.fn();
    const unsubscribe = subscribeLenis(changed);
    const detachLenis = attachLenis(lenis as never);
    expect(lenis.on).toHaveBeenCalledWith("scroll", onScroll);
    expect(getLenis()).toBe(lenis);
    expect(changed).toHaveBeenCalledTimes(1);

    detachScene();
    expect(lenis.off).toHaveBeenCalledWith("scroll", onScroll);
    detachLenis();
    expect(getLenis()).toBeUndefined();
    expect(changed).toHaveBeenCalledTimes(2);
    unsubscribe();
  });
});
