import { useSyncExternalStore } from "react";

let settled = false;
let started = false;
const listeners = new Set<() => void>();

function start() {
  if (started) return;
  started = true;
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (connection?.saveData || connection?.effectiveType?.endsWith("2g")) return;
  const done = () => setTimeout(() => {
    settled = true;
    listeners.forEach((tell) => tell());
  }, 600);
  if (document.readyState === "complete") done();
  else window.addEventListener("load", done, { once: true });
}

const subscribe = (tell: () => void) => {
  listeners.add(tell);
  start();
  return () => void listeners.delete(tell);
};

/**
 * True once this page has all its pictures. Only then are the next pages fetched ahead: earlier, their
 * pictures would hold up this one on a slow connection. Never on "data saver" or 2G.
 */
export const useSettled = () => useSyncExternalStore(subscribe, () => settled, () => false);
