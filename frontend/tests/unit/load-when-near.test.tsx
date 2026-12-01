import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LoadWhenNear } from "@/components/forms/load-when-near";

let trigger: ((entries: { isIntersecting: boolean }[]) => void) | undefined;
const disconnect = vi.fn();

beforeEach(() => {
  trigger = undefined;
  disconnect.mockClear();
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(cb: (entries: { isIntersecting: boolean }[]) => void) {
        trigger = cb;
      }
      observe = () => undefined;
      disconnect = disconnect;
    },
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("LoadWhenNear (lazy below-the-fold forms)", () => {
  it("reserves space and announces loading until near the viewport, then renders once", () => {
    const { container } = render(
      <LoadWhenNear label="Loading" reserveClassName="min-h-[650px]">
        <form aria-label="Enquiry" />
      </LoadWhenNear>,
    );
    const box = container.firstElementChild;
    expect(box).toHaveClass("min-h-[650px]"); // no layout shift when the form mounts
    expect(box).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText("Loading")).toHaveClass("sr-only");
    expect(screen.queryByRole("form")).not.toBeInTheDocument();

    act(() => {
      trigger?.([{ isIntersecting: false }]);
    });
    expect(screen.queryByRole("form")).not.toBeInTheDocument();

    act(() => {
      trigger?.([{ isIntersecting: true }]);
    });
    expect(screen.getByRole("form", { name: "Enquiry" })).toBeInTheDocument();
    expect(box).not.toHaveAttribute("aria-busy");
    expect(disconnect).toHaveBeenCalled();
  });
});
