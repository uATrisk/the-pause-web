"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";
import { isSheet, lessMotion } from "./useSheet";

/** For every page: the screen for when the internet drops, and a soft arrival when a phone moves to another page. */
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

  useLayoutEffect(() => {
    if (shown.current === pathname) return;
    shown.current = pathname;
    if (isSheet() && !lessMotion()) document.querySelector("main")?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "ease-out" });
  }, [pathname]);

  return null;
}
