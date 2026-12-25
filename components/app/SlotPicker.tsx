"use client";

import { useState } from "react";
import type { SessionFormat } from "@/lib/contracts";
import { groupByDay, indiaDate, indiaTime, longDay, shortDay } from "@/lib/dates";
import { formatTime } from "@/lib/format";

export interface PickableSlot {
  id: string;
  startsAt: string;
  format: SessionFormat;
}

const EVENING_FROM = "17:00";
const isEvening = (iso: string) => indiaTime(iso) >= EVENING_FROM;

/** Days with open times first, then that day's times. */
export function SlotPicker<T extends PickableSlot>({ slots, value, onChange }: {
  slots: T[];
  value: T | null;
  onChange: (slot: T) => void;
}) {
  const days = groupByDay(slots);
  const [asked, setAsked] = useState<string | null>(value ? indiaDate(value.startsAt) : null);
  const [day, times] = days.find(([d]) => d === asked) ?? days[0] ?? ["", []];
  const parts: [string, T[]][] = [
    ["Daytime", times.filter((s) => !isEvening(s.startsAt))],
    ["Evening", times.filter((s) => isEvening(s.startsAt))],
  ];
  const choice =
    "relative flex min-h-12 cursor-pointer items-center justify-center rounded-xl border border-[#7d8fa0] bg-white px-4 text-center font-bold transition-colors duration-200 hover:bg-[#f3f8fc] has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ring";

  return (
    <div className="@container">
      <fieldset>
        <legend className="mb-2 font-bold">Day</legend>
        <div className="grid grid-cols-5 gap-1.5 max-[359px]:grid-cols-4 @lg:grid-cols-4 @lg:gap-2">
          {days.map(([d]) => (
            <label key={d} className={`${choice} @max-lg:min-h-14 @max-lg:px-1`}>
              <input type="radio" name="slot-day" className="sr-only" checked={d === day} onChange={() => setAsked(d)} />
              {/* On a phone or in a pop-up the weekday stands above the date, so two weeks fit in three rows. */}
              <span className="@max-lg:sr-only">{shortDay(d)}</span>
              <span aria-hidden="true" className="leading-tight @lg:hidden">
                {shortDay(d).split(", ").map((part, i) => <span key={part} className={`block whitespace-nowrap ${i === 0 ? "text-[0.8rem] font-normal opacity-80" : "text-[0.95rem]"}`}>{part}</span>)}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {parts.map(([name, list]) =>
        list.length === 0 ? null : (
          <fieldset key={name} className="mt-5">
            <legend className="mb-2 font-bold">{name}<span className="sr-only">, {longDay(day)}</span></legend>
            <div className="grid grid-cols-2 gap-2 @xs:grid-cols-3 @lg:grid-cols-4">
              {list.map((s) => (
                <label key={s.id} className={choice}>
                  <input type="radio" name="slot-time" className="sr-only" checked={value?.id === s.id} onChange={() => onChange(s)} />
                  {formatTime(s.startsAt)}
                </label>
              ))}
            </div>
          </fieldset>
        )
      )}
    </div>
  );
}
