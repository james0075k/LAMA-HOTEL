import { readFileSync } from "node:fs";
import Module, { createRequire } from "node:module";
import { join } from "node:path";
import type { ReactNode } from "react";
import type * as ReactDomClient from "react-dom/client";
import type * as ReactDomServer from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { SegmentSlot } from "@/components/layout/segment-slot";

/*
 * QA bug #3 (hydration error #418). In the App Router a route segment arrives as a lazy RSC reference. When the page's
 * flight data streams in after hydration has started (slow server, slow phone), that lazy is still pending as React
 * hydrates. If the lazy is the direct child of a host element (<main>{children}</main>), React suspends on that host
 * element and its replay tries to claim the <main> DOM node a second time → mismatch → the whole page re-renders on the
 * client. A function component in between (SegmentSlot) makes the replay safe.
 *
 * The browser runs the React build vendored inside Next (next/dist/compiled/react*), not the npm `react-dom`, so the
 * test hydrates with that build, inside startTransition like Next does. Its `require("react")` is pointed at Next's
 * vendored React (react-dom refuses a different React version).
 */

interface VendoredReact {
  startTransition: (fn: () => void) => void;
  useEffect: (effect: () => void, deps: unknown[]) => void;
}
function loadNextReact(): {
  react: VendoredReact;
  client: typeof ReactDomClient;
  server: typeof ReactDomServer;
} {
  const req = createRequire(import.meta.url);
  const vendoredReact = req.resolve("next/dist/compiled/react");
  const M = Module as unknown as { _resolveFilename: (request: string, ...rest: unknown[]) => string };
  const original = M._resolveFilename;
  M._resolveFilename = function (request: string, ...rest: unknown[]) {
    if (request === "react") return vendoredReact;
    return original.call(this, request, ...rest);
  };
  try {
    return {
      react: req("next/dist/compiled/react") as VendoredReact,
      client: req("next/dist/compiled/react-dom/client") as typeof ReactDomClient,
      server: req("next/dist/compiled/react-dom/server.browser") as typeof ReactDomServer,
    };
  } finally {
    M._resolveFilename = original;
  }
}
const { react, client, server } = loadNextReact();

/** Renders nothing; its effect runs once the hydration (or the client re-render after a mismatch) has committed. */
function Committed({ onCommit }: { onCommit: () => void }) {
  react.useEffect(onCommit, []);
  return null;
}

const PAGE = <div>Page content</div>;

/**
 * A lazy node shaped like the RSC client's (react-server-dom-webpack): `_init` returns the value once the chunk is
 * fulfilled and throws the chunk (a thenable with a `status` field) while it is pending. The `status` field matters:
 * it lets React see the chunk resolved and *replay* the suspended unit — the path with the bug.
 */
function pendingSegment() {
  const listeners: (() => void)[] = [];
  // An Error that is also a thenable: React only checks for `.then` (and lint wants thrown values to be Errors).
  const chunk = Object.assign(new Error("segment data not here yet"), {
    status: "pending",
    value: null as ReactNode,
    then(cb: () => void) {
      if (chunk.status === "fulfilled") cb();
      else listeners.push(cb);
    },
  });
  const node = {
    $$typeof: Symbol.for("react.lazy"),
    _payload: chunk,
    _init: (c: typeof chunk) => {
      if (c.status === "fulfilled") return c.value;
      // The data lands while React has yielded (the next <script>self.__next_f.push(…)</script> is parsed), before
      // its next time slice — React then *replays* the suspended unit instead of restarting the render.
      queueMicrotask(arrive);
      throw c;
    },
  } as unknown as ReactNode;
  function arrive() {
    if (chunk.status === "fulfilled") return;
    chunk.status = "fulfilled";
    chunk.value = PAGE;
    for (const l of listeners.splice(0)) l();
  }
  return node;
}

async function hydrateWithLateSegment(wrap: (segment: ReactNode) => ReactNode) {
  const container = document.createElement("div");
  container.innerHTML = server.renderToString(
    <>
      {wrap(PAGE)}
      <Committed onCommit={() => undefined} />
    </>,
  );
  document.body.appendChild(container);
  const serverMain = container.querySelector("main");
  const errors: unknown[] = [];
  let root!: ReactDomClient.Root;
  // Wait for the commit, not a fixed time: on a busy CI runner hydration can take longer than any guess.
  const committed = new Promise<void>((resolve) => {
    // Next hydrates inside startTransition (next/dist/client/app-index.js): a concurrent render that can replay.
    react.startTransition(() => {
      root = client.hydrateRoot(
        container,
        <>
          {wrap(pendingSegment())}
          <Committed onCommit={resolve} />
        </>,
        { onRecoverableError: (e) => errors.push(e) },
      );
    });
  });
  await committed;
  const result = {
    errors: [...errors],
    keptServerHtml: container.querySelector("main") === serverMain,
    text: container.textContent,
  };
  root.unmount();
  container.remove();
  return result;
}

describe("SegmentSlot — route segment slot inside a host element", () => {
  const previous = (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT;
  afterEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = previous;
  });

  it("hydrates a late-arriving segment without a mismatch and keeps the server HTML", async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = false;
    const r = await hydrateWithLateSegment((s) => (
      <main id="main">
        <SegmentSlot>{s}</SegmentSlot>
      </main>
    ));
    expect(r.errors).toEqual([]);
    expect(r.keptServerHtml).toBe(true);
    expect(r.text).toBe("Page content");
  });

  it("documents the React behaviour it works around: a bare lazy child of <main> fails to hydrate", async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = false;
    const r = await hydrateWithLateSegment((s) => <main id="main">{s}</main>);
    // If this starts passing after a React upgrade, the workaround may no longer be needed (keep it anyway: harmless).
    expect(r.errors.length).toBeGreaterThan(0);
    expect(r.keptServerHtml).toBe(false);
  });
});

describe("SegmentSlot — where route segments meet host elements", () => {
  const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

  it.each([
    "src/app/[locale]/(site)/layout.tsx",
    "src/components/motion/page-transition.tsx",
    "src/components/admin/shell.tsx",
  ])("%s passes the segment through SegmentSlot", (file) => {
    expect(read(file)).toMatch(/<SegmentSlot>\{children\}<\/SegmentSlot>/);
  });

  it("is a client component (a server component would be erased before the browser)", () => {
    expect(read("src/components/layout/segment-slot.tsx").startsWith('"use client";')).toBe(true);
  });
});
