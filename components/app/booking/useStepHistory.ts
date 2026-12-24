import { useEffect, useRef } from "react";

const depthOf = (state: unknown) => (state as { pauseStep?: number } | null)?.pauseStep;

/**
 * Makes the phone's own Back button or swipe go one step back in the booking or in a therapist's form,
 * instead of leaving it. The browser is told only how many steps were taken, nothing about the answers.
 * `ready` is false until it is known where the page begins. `resumed`: it goes on where it was before it was loaded again.
 */
export function useStepHistory(index: number, locked: boolean, back: () => void, { ready = true, resumed = false } = {}) {
  /** How many steps this page has in the browser's history. */
  const depth = useRef(0);
  /** The next move in the history is our own. */
  const own = useRef(false);
  const latest = useRef({ index, locked, back });
  useEffect(() => { latest.current = { index, locked, back }; });

  useEffect(() => {
    if (!ready) return;
    const before = history.scrollRestoration;
    history.scrollRestoration = "manual"; // Every step starts at its top.
    function go(by: number) {
      own.current = true;
      history.go(by);
    }
    // Reloaded, or back from another page. If the answers are gone, their steps go too.
    const taken = depthOf(history.state);
    if (taken && resumed) depth.current = taken;
    else if (taken) go(-taken);

    function moved(event: PopStateEvent) {
      // Next.js can rewrite an entry when it loads the page again. Then it is simply the one before.
      const target = depthOf(event.state) ?? Math.max(0, depth.current - 1);
      if (own.current) {
        own.current = false;
        return;
      }
      if (target > depth.current) return go(depth.current - target); // Forward needs the answers of that step.
      // While a payment is being started, nothing may change.
      if (latest.current.locked) return go(depth.current - target);
      const steps = depth.current - target;
      depth.current = target;
      for (let i = 0; i < steps; i++) latest.current.back();
    }
    window.addEventListener("popstate", moved);
    return () => {
      window.removeEventListener("popstate", moved);
      history.scrollRestoration = before;
    };
  }, [ready, resumed]);

  useEffect(() => {
    if (!ready) return;
    if (index < depth.current) {
      own.current = true;
      history.go(index - depth.current);
      depth.current = index;
    }
    while (depth.current < index) {
      depth.current += 1;
      history.pushState({ pauseStep: depth.current }, "");
    }
  }, [index, ready]);
}
