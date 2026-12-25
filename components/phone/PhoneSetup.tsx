"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";
import { isSheet, lessMotion } from "./useSheet";
import { startWait } from "./wait";

/** For every page: the screen for when the internet drops, the logo when a page takes its time, and a soft arrival when a phone moves to another page. */
export function PhoneSetup() {
  const pathname = usePathname();
  const shown = useRef(pathname);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const register = () => void navigator.serviceWorker.register("/sw.js").catch(() => {});
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
    return () => window.removeEventListener("load", register);
  }, []);

  useEffect(() => {
    // From the public pages to the booking pages, and back, the browser loads a whole new page and says nothing meanwhile.
    const leave = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a");
      // A file opens beside the page, so nothing would take the logo away again.
      if (!link || link.target || link.type || link.hasAttribute("download") || link.origin !== location.origin) return;
      if (link.pathname !== location.pathname) startWait();
    };
    window.addEventListener("click", leave);
    return () => window.removeEventListener("click", leave);
  }, []);

  useLayoutEffect(() => {
    if (shown.current === pathname) return;
    shown.current = pathname;
    if (isSheet() && !lessMotion()) document.querySelector("main")?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "ease-out" });
  }, [pathname]);

  return null;
}
