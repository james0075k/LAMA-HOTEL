"use client";

import type { ReactNode } from "react";

/**
 * Put this between a host element and a route segment's `children`: `<main><SegmentSlot>{children}</SegmentSlot></main>`.
 *
 * Why (QA bug #3, hydration error 418): a segment reaches the client as a lazy RSC reference. When its flight data
 * streams in after hydration has started (busy server, slow phone), that lazy suspends. As the direct child of a host
 * element, it suspends *on that element*, and React's replay of a host element during hydration claims the DOM node a
 * second time → mismatch → React throws the server HTML away and re-renders the page on the client (slower LCP, CLS).
 * Suspending inside a function component instead replays safely. Renders no DOM, so the server HTML is unchanged.
 *
 * Must stay a client component: a server component would be erased before it reaches the browser.
 * Test: tests/unit/segment-slot.test.tsx (reproduces the failure with the React build Next ships).
 */
export function SegmentSlot({ children }: { children: ReactNode }) {
  return children;
}
