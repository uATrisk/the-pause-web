import type { KeptBooking } from "./machine";

/** The number goes up when the answers change shape, so an older one is never read. */
const KEY = "pause-booking-2";
const MINUTES = 60;

/**
 * A phone unloads a page that waits behind another app, so an unfinished booking is kept in this tab until it is paid.
 * It never leaves the browser, and goes when the tab closes, after an hour and on logging out.
 */
export function keepBooking(kept: KeptBooking | null) {
  try {
    if (kept) sessionStorage.setItem(KEY, JSON.stringify({ kept, at: Date.now() }));
    else sessionStorage.removeItem(KEY);
  } catch {
    // Without storage, loading the page again starts again.
  }
}

/** Only for a page that was loaded again or reached with Back. Someone who opens it anew starts anew. */
export function keptBooking(): KeptBooking | null {
  try {
    const [visit] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    if (visit?.type !== "reload" && visit?.type !== "back_forward") return null;
    const { kept, at } = JSON.parse(sessionStorage.getItem(KEY) ?? "{}");
    return kept && Date.now() - at < MINUTES * 60_000 ? kept : null;
  } catch {
    return null;
  }
}
