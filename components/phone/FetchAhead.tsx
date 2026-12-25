"use client";

import { useEffect } from "react";
import { useSettled } from "./useSettled";

/** The way out of the public pages. Both hold nothing private. */
const RULES = JSON.stringify({ prefetch: [{ urls: ["/book", "/login"], eagerness: "moderate" }] });
const WAKE_GAP_MS = 4 * 60_000;
const WAKE_KEY = "pause-wake-at";
let wokeAt = 0;

/** Wakes the server and database before someone taps into the app, at most once every 4 minutes per tab. */
function wake() {
  if (document.visibilityState === "hidden") return;
  const now = Date.now();
  let last = wokeAt;
  try { last = Math.max(last, Number(sessionStorage.getItem(WAKE_KEY)) || 0); } catch { /* private mode may block storage */ }
  if (last && now - last < WAKE_GAP_MS) return;
  wokeAt = now;
  try { sessionStorage.setItem(WAKE_KEY, String(now)); } catch { /* private mode may block storage */ }
  void fetch("/login", { method: "HEAD", cache: "no-store", keepalive: true, priority: "low", redirect: "manual" }).catch(() => {});
}

/**
 * Chrome gets these two pages just before they are tapped. Safari does not wait for a tap: it would get both each
 * time a public page opens, and on an address without https it writes an error for each. So only browsers that can
 * also prepare a whole page ahead, which are the ones that wait, are told about them.
 */
export function FetchAhead() {
  const settled = useSettled();

  useEffect(() => {
    if (!("prerendering" in document)) return;
    const rules = document.createElement("script");
    rules.type = "speculationrules";
    rules.textContent = RULES;
    document.body.append(rules);
    return () => rules.remove();
  }, []);

  useEffect(() => {
    if (!settled) return;
    wake();
    const back = () => { if (document.visibilityState === "visible") wake(); };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [settled]);

  return null;
}
