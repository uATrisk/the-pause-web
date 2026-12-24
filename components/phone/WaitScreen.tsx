"use client";

import { useEffect } from "react";
import { stopWait, useWait } from "./wait";
import "./phone.css";

/** The outline of a page, on phones, from the tap until the page is there. The page below keeps its place. */
export function WaitScreen() {
  const top = useWait();

  useEffect(() => {
    // The browser can bring this page back exactly as it was left.
    window.addEventListener("pageshow", stopWait);
    return () => window.removeEventListener("pageshow", stopWait);
  }, []);

  if (top === null) return null;
  return (
    <div className="phone-wait" style={{ top }} aria-hidden="true">
      <i /><i /><i /><i /><i />
    </div>
  );
}
