import { longDay } from "@/lib/dates";
import { Tally } from "../desk/Tally";
import { PendingLink } from "../PendingLink";

const short = (day: string) => longDay(day).slice(0, 3);
const many = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** Seven days, each with a pen stroke for every session. */
export function WeekStrip({ days, day, today }: {
  days: { date: string; sessions: number; free: number }[];
  /** The day that is open. */
  day: string;
  today: string;
}) {
  return (
    <nav aria-label="Days" className="week-strip">
      {days.map(({ date, sessions, free }) => (
        <PendingLink key={date} href={date === today ? "/coordinator" : `/coordinator?day=${date}`} aria-current={date === day ? "date" : undefined}>
          <span aria-hidden="true">{short(date)}</span>
          <strong aria-hidden="true">{Number(date.slice(8))}</strong>
          <Tally count={sessions} />
          <span className="sr-only">{date === today && "Today, "}{longDay(date)}: {many(sessions, "session")}, {free} free</span>
          {free > 0 && <span aria-hidden="true" className="week-free col-start-4">{free} free</span>}
        </PendingLink>
      ))}
    </nav>
  );
}
