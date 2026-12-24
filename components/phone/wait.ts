import { useSyncExternalStore } from "react";

/** Where the waiting screen starts, in pixels from the top. null while nothing is loading. */
let top: number | null = null;
let giveUp: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function set(next: number | null) {
  clearTimeout(giveUp);
  if (top === next) return;
  top = next;
  listeners.forEach((tell) => tell());
}

/** Another page was asked for. On a phone its outline shows until it arrives: see WaitScreen. */
export function startWait() {
  set(Math.max(0, Math.round(document.querySelector("main")?.getBoundingClientRect().top ?? 0)));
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

export const useWait = () => useSyncExternalStore(subscribe, () => top, () => null);
