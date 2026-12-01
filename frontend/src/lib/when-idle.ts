/**
 * Run `cb` after the page's load event, once the main thread is quiet (requestIdleCallback, 3 s cap).
 * Used to keep non-essential JS (smooth scroll, GSAP scroll stories) off the critical path to LCP and out of TBT.
 * Returns a cancel function.
 */
export function whenIdle(cb: () => void, timeout = 3000): () => void {
  let idleId: number | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = () => {
    if ("requestIdleCallback" in window) idleId = window.requestIdleCallback(cb, { timeout });
    else timer = setTimeout(cb, 1);
  };
  if (document.readyState === "complete") schedule();
  else window.addEventListener("load", schedule, { once: true });
  return () => {
    window.removeEventListener("load", schedule);
    if (idleId !== undefined) window.cancelIdleCallback(idleId);
    if (timer !== undefined) clearTimeout(timer);
  };
}

/**
 * Like whenIdle, but also fires on the visitor's first interaction (pointer, key) — whichever comes first.
 * For things only needed once someone acts (toasts, interaction animations): never on the critical path, but ready
 * before the result of that first action. Fires once. Returns a cancel function.
 */
export function afterIdleOrInteraction(cb: () => void, timeout = 3000): () => void {
  let done = false;
  const events = ["pointerdown", "keydown"] as const;
  const fire = () => {
    if (done) return;
    done = true;
    cleanup();
    cb();
  };
  const cancelIdle = whenIdle(fire, timeout);
  for (const e of events) window.addEventListener(e, fire, { once: true, passive: true, capture: true });
  function cleanup() {
    cancelIdle();
    for (const e of events) window.removeEventListener(e, fire, { capture: true });
  }
  return cleanup;
}
