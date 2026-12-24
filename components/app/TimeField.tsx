import type { ComponentProps } from "react";
import { formatClock } from "@/lib/format";
import { field } from "./styles";

const FIRST = 6 * 60;
const LAST = 23 * 60 + 45;
const STEP = 15;
const clock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
const TIMES = Array.from({ length: (LAST - FIRST) / STEP + 1 }, (_, i) => clock(FIRST + i * STEP));

/**
 * A time of day from a list, in India time. Safari fills its own empty time field with the time now, so nobody can
 * tell if a time was chosen. A `value` between two quarters of an hour is added to the list.
 */
export function TimeField({ value, onChange, className = "", ...select }: Omit<ComponentProps<"select">, "value" | "onChange"> & {
  /** HH:MM, or "" when none is chosen. */
  value: string;
  onChange: (time: string) => void;
}) {
  const times = value && !TIMES.includes(value) ? [...TIMES, value].sort() : TIMES;
  return (
    <select {...select} value={value} onChange={(e) => onChange(e.target.value)} className={`${field} ${value ? "" : "text-muted-foreground"} ${className}`}>
      {!value && <option value="">Choose a time</option>}
      {times.map((time) => <option key={time} value={time}>{formatClock(time)}</option>)}
    </select>
  );
}
