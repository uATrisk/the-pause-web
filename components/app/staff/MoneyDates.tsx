"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { addDays, dayMonth, daysBetween } from "@/lib/dates";
import { DateJump } from "../DateField";
import { field } from "../styles";

const MOST = 366;

export interface Preset { name: string; from: string; to: string }

/** Which days the whole page is about. */
export function MoneyDates({ from, to, presets }: { from: string; to: string; presets: Preset[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const go = (days: { from: string; to: string }) => start(() => router.push(`/coordinator/money?from=${days.from}&to=${days.to}`));
  const chosen = presets.findIndex((p) => p.from === from && p.to === to);

  /** The other end moves along when the days would be the wrong way round, or more than a year. */
  function pick(next: { from: string } | { to: string }) {
    const days = { from, to, ...next };
    const length = daysBetween(days.from, days.to);
    if (length < 0) go("from" in next ? { from: next.from, to: next.from } : { from: next.to, to: next.to });
    else if (length >= MOST) go("from" in next ? { from: next.from, to: addDays(next.from, MOST - 1) } : { from: addDays(next.to, 1 - MOST), to: next.to });
    else go(days);
  }

  return (
    <div role="group" aria-label="Days" aria-busy={pending} className={`grid grid-cols-2 gap-3 sm:flex sm:flex-wrap ${pending ? "opacity-60" : ""}`}>
      <select aria-label="Time" className={`${field} col-span-2 sm:w-52`} value={chosen} onChange={(e) => { const p = presets[Number(e.target.value)]; if (p) go(p); }}>
        {chosen < 0 && <option value={-1}>Your own dates</option>}
        {presets.map((p, i) => <option key={p.name} value={i}>{p.name}</option>)}
      </select>
      <DateJump aria-label="From" before="From" value={from} text={dayMonth} className="sm:w-44" onPick={(date) => pick({ from: date })} />
      <DateJump aria-label="To" before="To" value={to} text={dayMonth} className="sm:w-44" onPick={(date) => pick({ to: date })} />
    </div>
  );
}
