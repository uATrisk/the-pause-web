import { useSyncExternalStore } from "react";

interface InstallEvent extends Event { prompt: () => Promise<unknown> }
export type InstallWay = "ask" | "steps" | null;

let asked: InstallEvent | null = null;
let done = false;
let started = false;
const listeners = new Set<() => void>();
const tellAll = () => listeners.forEach((tell) => tell());

function start() {
  if (started) return;
  started = true;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault(); // Never by itself. Only when someone taps the button.
    asked = event as InstallEvent;
    tellAll();
  });
  window.addEventListener("appinstalled", () => { done = true; asked = null; tellAll(); });
}

function way(): InstallWay {
  if (done || matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone) return null;
  if (asked) return "ask";
  // An iPhone never offers it, so people are shown where it is.
  return /iPhone|iPod/.test(navigator.userAgent) && /Safari/.test(navigator.userAgent) ? "steps" : null;
}

const subscribe = (tell: () => void) => {
  listeners.add(tell);
  start();
  return () => void listeners.delete(tell);
};

/** How this phone can put The Pause on its home screen, or null when it cannot or already has. */
export const useInstall = () => useSyncExternalStore(subscribe, way, () => null);

export async function askToInstall() {
  const event = asked;
  asked = null;
  await event?.prompt();
  tellAll();
}
