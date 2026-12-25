"use client";

import { useEffect } from "react";
import { stopWait, useWait } from "./wait";
import "./phone.css";

/**
 * The logo, gently breathing, when the next page takes longer than a moment. A quick page never shows it, and until it
 * shows, the page below can still be tapped.
 */
export function WaitScreen() {
  const place = useWait();

  useEffect(() => {
    // The browser can bring this page back exactly as it was left.
    window.addEventListener("pageshow", stopWait);
    return () => window.removeEventListener("pageshow", stopWait);
  }, []);

  if (place === null) return null;
  const { now, ...style } = place;
  return (
    <div className={now ? "wait wait-now" : "wait"} style={style} aria-hidden="true">
      {/* The file is already here: it is the logo of every page. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/logo-colour.svg" alt="" width="1010" height="204" />
    </div>
  );
}
