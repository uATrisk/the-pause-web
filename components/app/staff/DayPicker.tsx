"use client";

import { useRouter } from "next/navigation";
import { useTransition, type ReactNode } from "react";
import { addDays, daySpan } from "@/lib/dates";
import { DateJump } from "../DateField";
import { PendingLink } from "../PendingLink";
import { tapLink } from "../styles";

function Arrow({ href, name, back = false }: { href: string; name: string; back?: boolean }) {
  return (
    <PendingLink href={href} aria-label={name} className="relative grid size-11 shrink-0 place-items-center rounded-lg transition-colors duration-200 hover:bg-secondary">
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={back ? "m14.5 5.5-6 6.5 6 6.5" : "m9.5 5.5 6 6.5-6 6.5"} />
      </svg>
    </PendingLink>
  );
}

const NAMES = {
  day: { previous: "Previous day", next: "Next day", now: "Back to today", pick: "Choose a day" },
  week: { previous: "Previous week", next: "Next week", now: "Back to today", pick: "Choose a week" },
};

/**
 * One box to move a page a day or a week back or forward, or straight to a date. By weeks, `value` is the
 * first of the seven days. `children` stand beside it.
 */
export function DayPicker({ path, by, value, today, slim = false, children }: {
  path: string;
  /** Also the name in the web address. */
  by: "day" | "week";
  value: string;
  today: string;
  /** Without a box, below a row of days. */
  slim?: boolean;
  children?: ReactNode;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const names = NAMES[by];
  const step = by === "week" ? 7 : 1;
  const to = (date: string) => `${path}?${by}=${date}`;
  return (
    <div className={`flex flex-wrap items-center ${slim ? "gap-x-3 max-[760px]:justify-between" : "gap-3"}`} aria-busy={pending}>
      <div className={`flex items-center justify-between ${slim ? "-ml-3" : "w-full rounded-xl border border-[#7d8fa0] bg-white px-0.5 sm:w-auto"}`}>
        <Arrow back href={to(addDays(value, -step))} name={names.previous} />
        <DateJump
          bare aria-label={names.pick} className={`justify-center ${slim ? "" : "sm:min-w-44"} ${pending ? "opacity-60" : ""}`}
          value={value} text={by === "week" ? (date) => daySpan(date, addDays(date, 6)) : undefined}
          onPick={(date) => start(() => router.push(to(date)))}
        />
        <Arrow href={to(addDays(value, step))} name={names.next} />
      </div>
      {children}
      {value !== today && <PendingLink href={path} className={`${tapLink} ${slim ? "" : "max-sm:mx-auto"}`}>{names.now}</PendingLink>}
    </div>
  );
}
