import { useSyncExternalStore } from "react";

/** Where the waiting screen starts, in pixels from the top and from the left. null while nothing is loading. */
interface Place { top: number; left: number; now: boolean }
let place: Place | null = null;
let giveUp: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function set(next: Place | null) {
  clearTimeout(giveUp);
  if (place === next) return;
  place = next;
  listeners.forEach((tell) => tell());
}

/** Another page was asked for. If it takes more than a moment, or right away with now, the logo shows until it arrives: see WaitScreen. */
export function startWait(now = false) {
  const box = document.querySelector("main")?.getBoundingClientRect();
  // Beside the menu of the admin and the therapists, and below the header of everyone else.
  const beside = document.querySelector(".desk") !== null;
  set({ top: Math.max(0, Math.round(box?.top ?? 0)), left: beside ? Math.max(0, Math.round(box?.left ?? 0)) : 0, now });
  // Someone can stop a page from loading, and no browser says so.
  giveUp = setTimeout(stopWait, 12_000);
}

export function stopWait() {
  set(null);
}

const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};

export const useWait = () => useSyncExternalStore(subscribe, () => place, () => null);
