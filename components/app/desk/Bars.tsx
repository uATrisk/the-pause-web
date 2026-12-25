"use client";

import { useState } from "react";
import type { AmountPoint } from "@/lib/contracts";
import { formatFee } from "@/lib/format";

const HIGH = 176;
const short = (paise: number) => {
  const rupees = paise / 100;
  const text = Math.abs(rupees) >= 100_000 ? `${+(rupees / 100_000).toFixed(1)}L` : Math.abs(rupees) >= 10_000 ? `${+(rupees / 1000).toFixed(1)}K` : rupees.toLocaleString("en-IN");
  return `₹${text.replace("-", "")}`.replace("₹", rupees < 0 ? "−₹" : "₹");
};

/** A round number at or above the highest bar. */
function ceiling(value: number) {
  if (value <= 0) return 0;
  const size = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 2.5, 5, 10].map((n) => n * size).find((n) => n >= value)!;
}

/** One bar for each day or month. Days on which more went back than came in hang below the line. */
export function Bars({ points, name }: { points: AmountPoint[]; /** Read out. The table below the chart has every number. */ name: string }) {
  const [at, setAt] = useState<number | null>(null);
  const top = ceiling(Math.max(0, ...points.map((p) => p.amountPaise)));
  const low = -ceiling(-Math.min(0, ...points.map((p) => p.amountPaise)));
  const range = top - low || 1;
  const zero = (top / range) * HIGH;
  const ticks = [...new Set([top, top / 2, 0, low])].filter((t) => t !== 0 || range > 1);
  // As many dates as fit under the bars.
  const every = Math.ceil(points.length / 8);
  const shown = at === null ? null : points[at];
  if (top === 0 && low === 0) return <p className="py-8 text-center text-muted-foreground">No money moved in these days.</p>;
  return (
    <div role="img" aria-label={name} className="relative pt-7 select-none" onPointerLeave={() => setAt(null)}>
      <div className="relative ml-14" style={{ height: HIGH }}>
        {ticks.map((tick) => (
          <span key={tick} className={`absolute inset-x-0 border-t ${tick === 0 ? "border-[#7d8fa0]" : ""}`} style={{ top: ((top - tick) / range) * HIGH }}>
            <span className="absolute right-full mr-2.5 -translate-y-1/2 text-xs whitespace-nowrap text-muted-foreground tabular-nums">{short(tick)}</span>
          </span>
        ))}
        <div className="absolute inset-0 flex">
          {points.map((p, i) => {
            const height = (Math.abs(p.amountPaise) / range) * HIGH;
            return (
              <span key={p.date} className="relative flex-1" onPointerEnter={() => setAt(i)} onPointerDown={() => setAt(i)}>
                <span
                  className={`absolute left-1/2 w-[calc(100%-2px)] max-w-6 -translate-x-1/2 bg-accent transition-opacity duration-150 ${p.amountPaise < 0 ? "rounded-b-[4px]" : "rounded-t-[4px]"} ${at !== null && at !== i ? "opacity-45" : ""}`}
                  style={p.amountPaise < 0 ? { top: zero, height } : { bottom: HIGH - zero, height }}
                />
              </span>
            );
          })}
        </div>
        {shown && (
          <span
            className="pointer-events-none absolute -top-7 z-10 rounded-lg bg-[#0f2744] px-2.5 py-1 text-sm whitespace-nowrap text-white"
            style={{ left: `${((at! + 0.5) / points.length) * 100}%`, transform: `translateX(-${Math.round(((at! + 0.5) / points.length) * 100)}%)` }}
          >
            <strong>{formatFee(shown.amountPaise)}</strong> {shown.label}
          </span>
        )}
      </div>
      <div className="mt-2 ml-14 flex text-xs text-muted-foreground">
        {points.map((p, i) => <span key={p.date} className="relative h-4 flex-1">{i % every === 0 && <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap">{p.label}</span>}</span>)}
      </div>
    </div>
  );
}
