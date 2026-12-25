"use client";

import type { CSSProperties } from "react";
import { formatTime } from "@/lib/format";
import { useNow } from "../useNow";

const HOUR = 3_600_000;
/** Closer than this, in hours, the time would lie half over the hour beside it. */
const NEAR = 0.45;

/** Where the day has got to. It moves along on an open page. */
export function NowLine({ now: serverNow, from, hours }: { now: string; /** When the page of hours starts. */ from: string; hours: number }) {
  const now = useNow(serverNow);
  const at = (now - Date.parse(from)) / HOUR;
  if (at < 0 || at > hours) return null;
  const hour = Math.round(at);
  return (
    <>
      {Math.abs(at - hour) < NEAR && <li aria-hidden="true" className="day-hide" style={{ "--at": hour } as CSSProperties} />}
      <li aria-hidden="true" className="day-now" style={{ "--at": at } as CSSProperties}><span suppressHydrationWarning>{formatTime(new Date(now).toISOString())}</span></li>
    </>
  );
}
