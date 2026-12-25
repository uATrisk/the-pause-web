import type { ClinicianSessionDto } from "@/lib/contracts";
import { indiaDate, longDay, startsMonth } from "@/lib/dates";
import { formatPlace, formatTime } from "@/lib/format";
import { DayName } from "../desk/DayName";
import { Standing } from "../desk/Standing";
import { PendingLink } from "../PendingLink";

/** The next thing to know about a session: how it ended, a link that is missing, or that there is something to read. */
function News({ session: s, now }: { session: ClinicianSessionDto; now: string }) {
  if (s.status !== "confirmed") return <Standing status={s.status} />;
  if (s.endsAt <= now) return <span className="slip">What happened?</span>;
  if (s.format === "online" && !s.meetingUrl) return <span className="slip">No link yet</span>;
  return s.intakeSubmitted ? <span className="text-muted-foreground">Questions answered</span> : null;
}

const and = (words: string[]) => (words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}` : words[0]);

/** A therapist's sessions, one row for each day, like the page with their times. */
export function WeekSessions({ days, today, now, sessions, free }: {
  days: string[];
  today: string;
  now: string;
  sessions: ClinicianSessionDto[];
  /** When the therapist can still be booked on a day. */
  free?: (day: string) => string[];
}) {
  return (
    <div className="@container border-b">
      {days.map((day, i) => {
        const list = sessions.filter((s) => indiaDate(s.startsAt) === day);
        const open = free?.(day) ?? [];
        return (
          <section key={day} aria-label={longDay(day)} className="grid grid-cols-[5.6rem_1fr] gap-x-3 border-t py-4 @xl:grid-cols-[7.5rem_1fr]">
            <DayName day={day} today={today} month={startsMonth(days, i, today)} />
            <div className="min-w-0 pt-1">
              {list.length > 0 && (
                <ul className="grid gap-2">
                  {list.map((s) => (
                    <li key={s.id} className="app-tap grid gap-x-4 max-sm:pr-7! @xl:grid-cols-[5.2rem_1.3fr_1fr_9.5rem] @xl:items-baseline">
                      <strong>{formatTime(s.startsAt)}</strong>
                      <PendingLink href={`/clinician/sessions/${s.id}`} className="app-open font-bold break-words text-accent">{s.patientName}</PendingLink>
                      <span className="text-muted-foreground @xl:text-foreground">{formatPlace(s)}</span>
                      <span className="empty:hidden"><News session={s} now={now} /></span>
                    </li>
                  ))}
                </ul>
              )}
              {open.length > 0 ? (
                <p className={`text-muted-foreground ${list.length > 0 ? "mt-1.5" : ""}`}>{list.length > 0 ? "Also free at " : "Free at "}{and(open.map((at) => formatTime(at)))}</p>
              ) : list.length === 0 && <p className="text-muted-foreground">Nothing booked, no free times</p>}
            </div>
          </section>
        );
      })}
    </div>
  );
}
