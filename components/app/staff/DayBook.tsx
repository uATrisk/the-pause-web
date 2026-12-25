import type { CSSProperties, ReactNode } from "react";
import type { CoordinatorBookingDto, CoordinatorSlotDto } from "@/lib/contracts";
import { indiaTime } from "@/lib/dates";
import { formatPlace, formatTime } from "@/lib/format";
import { Tick } from "../desk/Tick";
import { PendingLink } from "../PendingLink";
import { paymentText } from "./BookingList";
import { BookTime } from "./BookTime";
import { NowLine } from "./NowLine";

const HOUR = 3_600_000;
/** The page is never shorter than this many hours, so one lonely session does not look lost. */
const LEAST = 9;
/** Below this many hours a session has room for one line only. */
const SHORT = 0.7;

/** The one thing to know about a session: what is missing, or how it ended. */
function markOf(b: CoordinatorBookingDto, now: string): ReactNode {
  if (b.status === "completed") return <><Tick /><span className="sr-only">Completed</span></>;
  if (b.status === "no_show") return "Did not attend";
  if (b.status === "held") return "Paying now";
  if (b.endsAt <= now) return <span className="slip">What happened?</span>;
  if (b.format === "online" && !b.meetingUrl) return <span className="slip">No link yet</span>;
  if (!b.payment && !b.clinicPayment) return <span className="slip">Not paid</span>;
  return null;
}

/** One day of the whole clinic: a page of hours with a column for each therapist, and a plain list on a phone. */
export function DayBook({ bookings, slots, now, isToday, order }: {
  /** Without the ones that were cancelled. */
  bookings: CoordinatorBookingDto[];
  /** Times that can still be booked. */
  slots: CoordinatorSlotDto[];
  now: string;
  isToday: boolean;
  /** The therapists as the clinic has ordered them. */
  order: string[];
}) {
  const all = [...bookings, ...slots].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  if (all.length === 0) return null;
  const people = [...new Map(all.map((s) => [s.therapistId, s.therapistName]))].sort(([a], [b]) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
  const floor = (at: string) => Date.parse(at) - Number(indiaTime(at).slice(3)) * 60_000;
  const start = floor(all[0].startsAt);
  const last = Math.max(...all.map((s) => Date.parse(s.endsAt)));
  const hours = Math.max(LEAST, Math.ceil((last - start) / HOUR) + 0.25);
  const place = (s: { startsAt: string; endsAt: string; therapistId: string }) => ({
    "--col": people.findIndex(([id]) => id === s.therapistId),
    "--at": (Date.parse(s.startsAt) - start) / HOUR,
    "--long": (Date.parse(s.endsAt) - Date.parse(s.startsAt)) / HOUR,
  }) as CSSProperties;
  const short = (s: { startsAt: string; endsAt: string }) => (Date.parse(s.endsAt) - Date.parse(s.startsAt)) / HOUR < SHORT;
  const line = <NowLine key="now" now={now} from={new Date(start).toISOString()} hours={hours} />;
  const next = all.findIndex((s) => s.endsAt > now);

  return (
    <div className="day-scroll" tabIndex={people.length > 3 ? 0 : undefined} role={people.length > 3 ? "group" : undefined} aria-label={people.length > 3 ? "The day, by therapist" : undefined}>
      <div className="day-sheet" style={{ "--cols": people.length, "--hours": hours } as CSSProperties}>
        <div className="day-heads">
          <span />
          {people.map(([id, name]) => <PendingLink key={id} href={`/coordinator/therapists/${id}`}>{name}</PendingLink>)}
        </div>
        <div className="day-body">
          <ol aria-hidden="true" className="day-hours">
            {Array.from({ length: Math.floor(hours) + 1 }, (_, i) => (
              <li key={i} style={{ "--at": i } as CSSProperties}><span>{formatTime(new Date(start + i * HOUR).toISOString()).replace(":00", "")}</span></li>
            ))}
          </ol>
          <ul className="day-list">
            {all.flatMap((s, i) => {
              const row = "status" in s ? (
                <li key={s.id} style={place(s)} className={`${s.endsAt <= now || s.status === "completed" || s.status === "no_show" ? "day-over" : "day-next"} ${short(s) ? "day-short" : ""}`}>
                  <span className="day-time">{formatTime(s.startsAt)}</span>
                  <PendingLink href={`/coordinator/bookings/${s.id}`} className="day-open day-name">{s.patientName}</PendingLink>
                  <span className="day-more">
                    <span aria-hidden="true" className="max-[760px]:hidden">{formatTime(s.startsAt)}, </span>
                    <span className="day-whom">{s.therapistName}, </span>
                    {formatPlace(s).toLowerCase()}. {paymentText(s)}
                  </span>
                  <span className="day-mark text-sm">{markOf(s, now)}</span>
                </li>
              ) : (
                <li key={s.id} style={place(s)} className={`day-free ${short(s) ? "day-short" : ""}`}><BookTime slot={s} /></li>
              );
              return isToday && i === next ? [line, row] : [row];
            })}
            {isToday && next < 0 && line}
          </ul>
        </div>
      </div>
    </div>
  );
}
