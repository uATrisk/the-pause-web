"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { addDays, isDate } from "@/lib/dates";
import { PendingLink } from "../PendingLink";
import { field, outlineButton } from "../styles";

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
    <div className="flex flex-wrap items-center gap-2" aria-busy={pending}>
      <PendingLink href={to(addDays(value, -step))} className={`${outlineButton} relative`}>{names.previous}</PendingLink>
      <PendingLink href={to(addDays(value, step))} className={`${outlineButton} relative`}>{names.next}</PendingLink>
      <label className="flex items-center gap-2">
        <span className="sr-only">{names.pick}</span>
        <input
          key={value}
          type="date"
          defaultValue={value}
          className={`${field} w-auto min-w-40`}
          onChange={(event) => {
            const date = event.target.value;
            if (isDate(date) && date !== value) start(() => router.push(to(date)));
          }}
        />
      </label>
      {value !== today && (
        <PendingLink href={path} className="relative inline-flex min-h-11 items-center px-2 font-bold text-accent underline underline-offset-4">
          {names.now}
        </PendingLink>
      )}
    </div>
  );
}
