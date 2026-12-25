"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";
import { flushSync } from "react-dom";
import { isSheet, lessMotion } from "./useSheet";
import { startWait, stopWait } from "./wait";

const PHONE = "(max-width: 760px)";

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
    let leaving = false;
    let first = 0;
    let second = 0;
    let timer = 0;

    const cancel = () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
      window.clearTimeout(timer);
      first = second = timer = 0;
    };

    const reset = () => {
      leaving = false;
      cancel();
      stopWait();
      document.querySelectorAll(".phone-bar [data-tapped]").forEach((el) => el.removeAttribute("data-tapped"));
      document.querySelectorAll(".phone-bar[data-leaving]").forEach((el) => el.removeAttribute("data-leaving"));
    };

    const leave = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a");
      // A file opens beside the page, so nothing would take the logo away again.
      if (!link || link.target || link.type || link.hasAttribute("download") || link.origin !== location.origin) return;
      if (link.pathname === location.pathname) return;

      if (!matchMedia(PHONE).matches) {
        startWait();
        return;
      }

      // On phones, iPhone Safari can pause drawing as soon as a new document starts loading, so paint the tap and logo first.
      event.preventDefault();
      if (leaving) return;
      leaving = true;

      const bar = link.closest(".phone-bar");
      if (bar) {
        bar.setAttribute("data-leaving", "");
        bar.querySelectorAll("[data-tapped]").forEach((el) => el.removeAttribute("data-tapped"));
        link.setAttribute("data-tapped", "");
      }

      flushSync(() => startWait(true));

      let gone = false;
      const go = () => {
        if (gone) return;
        gone = true;
        cancel();
        location.assign(link.href);
      };

      timer = window.setTimeout(go, 100);
      first = requestAnimationFrame(() => {
        second = requestAnimationFrame(go);
      });
    };

    window.addEventListener("click", leave);
    window.addEventListener("pageshow", reset);
    return () => {
      cancel();
      window.removeEventListener("click", leave);
      window.removeEventListener("pageshow", reset);
    };
  }, []);

  useLayoutEffect(() => {
    if (shown.current === pathname) return;
    shown.current = pathname;
    if (isSheet() && !lessMotion()) document.querySelector("main")?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "ease-out" });
  }, [pathname]);

  return null;
}
