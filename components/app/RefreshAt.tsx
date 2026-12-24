"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const LONGEST = 12 * 3_600_000;

/** Loads the page again when something on it changes by the clock. */
export function RefreshAt({ time, now }: { time: number | null; now: number }) {
  const router = useRouter();
  useEffect(() => {
    if (time === null || time - now > LONGEST) return;
    const timer = setTimeout(() => router.refresh(), time - now + 1000);
    return () => clearTimeout(timer);
  }, [router, time, now]);
  return null;
}
