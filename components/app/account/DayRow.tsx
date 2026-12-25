import type { PatientBookingDto } from "@/lib/contracts";
import { addDays, indiaDate, longDay, weekday } from "@/lib/dates";
import { formatPlace, formatTime } from "@/lib/format";
import { PendingLink } from "../PendingLink";
import { StatusText } from "../StatusText";

const month = (date: string) => longDay(date).split(" ")[2];

/** The day of a session as large as in a diary. The words beside it say the whole date to a screen reader. */
export function BigDay({ date, short = false }: { date: string; short?: boolean }) {
  return (
    <span className="note-day">
      <span className="sr-only">{longDay(date)}: </span>
      <span aria-hidden="true" className="note-number">{Number(date.slice(8))}</span>
      <span aria-hidden="true">{short ? month(date).slice(0, 3) : month(date)}</span>
    </span>
  );
}

/** "Today", "Tomorrow" or "Thursday". The number beside it says the date, and the year stands here when it is another one. */
export function nameOfDay(startsAt: string, today: string, near = false) {
  const day = indiaDate(startsAt);
  if (near && day === today) return "Today";
  if (near && day === addDays(today, 1)) return "Tomorrow";
  return day.slice(0, 4) === today.slice(0, 4) ? weekday(day) : `${weekday(day)}, ${day.slice(0, 4)}`;
}

export function RowArrow() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="row-arrow" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m9.500 5.500 6 6.500-6 6.500" />
    </svg>
  );
}

/** One session in a list. The whole row opens it. */
export function DayRow({ booking: b, today, near, tag }: {
  booking: PatientBookingDto;
  today: string;
  /** Say "Tomorrow" instead of the day. */
  near?: boolean;
  /** Say how it stands. */
  tag: boolean;
}) {
  const day = indiaDate(b.startsAt);
  return (
    <li>
      <PendingLink href={`/account/bookings/${b.id}`} className="day-row">
        <BigDay date={day} short />
        <span className="min-w-0">
          <strong className="block">{nameOfDay(b.startsAt, today, near)}, {formatTime(b.startsAt)}</strong>
          <span className="block break-words">{b.therapist.name}</span>
          <span className="block text-muted-foreground">{formatPlace(b)}</span>
          {tag && <StatusText status={b.status} />}
        </span>
        <RowArrow />
      </PendingLink>
    </li>
  );
}
