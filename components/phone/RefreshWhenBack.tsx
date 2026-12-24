"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const AWAY_MS = 60_000;

/** An installed app has no reload button, so a list that was left for a minute or more loads again by itself. */
export function RefreshWhenBack() {
  const router = useRouter();
  useEffect(() => {
    let left = 0;
    const change = () => {
      if (document.hidden) left = Date.now();
      else if (left && Date.now() - left > AWAY_MS) router.refresh();
    };
    document.addEventListener("visibilitychange", change);
    return () => document.removeEventListener("visibilitychange", change);
  }, [router]);
  return null;
}
