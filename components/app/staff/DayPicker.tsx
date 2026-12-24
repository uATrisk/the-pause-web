"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { addDays, isDate } from "@/lib/dates";
import { PendingLink } from "../PendingLink";
import { field, outlineButton, tapLink } from "../styles";

const arrow = `${outlineButton} relative max-sm:size-12 max-sm:px-0`;

function Arrow({ back = false }: { back?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={back ? "m14.5 5.5-6 6.5 6 6.5" : "m9.5 5.5 6 6.5-6 6.5"} />
    </svg>
  );
}

/** Moves a page one step back or forward, or straight to a date. */
export function DayPicker({ path, param, value, step, today, names }: {
  path: string;
  param: string;
  value: string;
  step: number;
  today: string;
  names: { previous: string; next: string; now: string; pick: string };
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const to = (date: string) => `${path}?${param}=${date}`;
  return (
    <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2 sm:flex sm:flex-wrap" aria-busy={pending}>
      <PendingLink href={to(addDays(value, -step))} className={arrow}><Arrow back /><span className="max-sm:sr-only">{names.previous}</span></PendingLink>
      <PendingLink href={to(addDays(value, step))} className={`${arrow} max-sm:order-1`}><span className="max-sm:sr-only">{names.next}</span><Arrow /></PendingLink>
      <label className="min-w-0">
        <span className="sr-only">{names.pick}</span>
        <input
          key={value}
          type="date"
          defaultValue={value}
          className={`${field} sm:w-auto sm:min-w-44`}
          onChange={(event) => {
            const date = event.target.value;
            if (isDate(date) && date !== value) start(() => router.push(to(date)));
          }}
        />
      </label>
      {value !== today && (
        <PendingLink href={path} className={`${tapLink} px-2 max-sm:order-2 max-sm:col-span-3 max-sm:justify-self-center`}>
          {names.now}
        </PendingLink>
      )}
    </div>
  );
}
