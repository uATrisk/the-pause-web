import type { ClinicianSessionDto } from "@/lib/contracts";
import { dayMonth, indiaDate, longDay, weekday } from "@/lib/dates";
import { formatPlace, formatTime } from "@/lib/format";
import { Standing } from "../desk/Standing";
import { PendingLink } from "../PendingLink";
import { tapLink } from "../styles";

/** The next thing to know about a session: how it ended, a link that is missing, or that there is something to read. */
function News({ session: s }: { session: ClinicianSessionDto }) {
  if (s.status !== "confirmed") return <Standing status={s.status} />;
  return (
    <span className="text-muted-foreground">
      {s.format === "online" && !s.meetingUrl && <strong className="text-foreground">No link yet{s.intakeSubmitted && ". "}</strong>}
      {s.intakeSubmitted && "Questions answered"}
    </span>
  );
}

/** A therapist's sessions, one row for each day, like the page with their times. */
export function WeekSessions({ days, today, now, sessions, free }: {
  days: string[];
  today: string;
  now: string;
  sessions: ClinicianSessionDto[];
  /** How many times can still be booked on a day. */
  free?: (day: string) => number;
}) {
  return (
    <div className="@container">
      <div className="divide-y overflow-hidden rounded-2xl border border-line bg-white">
        {days.map((day) => {
          const list = sessions.filter((s) => indiaDate(s.startsAt) === day);
          const open = free?.(day) ?? 0;
          return (
            <section key={day} aria-label={longDay(day)} className={`grid gap-x-6 gap-y-1 px-5 @3xl:grid-cols-[10rem_1fr] ${list.length > 0 ? "py-3" : "py-1.5"} ${day === today ? "bg-[#f4f8fc]" : ""}`}>
              <h2 className="flex min-h-11 items-center gap-2 self-start font-sans text-base tracking-normal whitespace-nowrap">
                <strong className={day === today ? "text-accent" : ""}>{day === today ? "Today" : weekday(day)}</strong>
                <span className="text-muted-foreground">{dayMonth(day)}</span>
                {list.length === 0 && <span className="ml-auto text-muted-foreground @3xl:hidden">{open > 0 ? `${open} free` : "Nothing booked"}</span>}
              </h2>
              {list.length === 0 ? (
                <p className="hidden items-center text-muted-foreground @3xl:flex">Nothing booked{open > 0 && `, ${open} free ${open === 1 ? "time" : "times"}`}</p>
              ) : (
                <ul className="grid gap-2">
                  {list.map((s) => (
                    <li key={s.id} className={`app-tap grid grid-cols-[5rem_1fr] gap-x-3 rounded-xl border py-2.5 pl-4 pr-4 @2xl:grid-cols-[5rem_1.2fr_0.9fr_1.15fr] @2xl:items-center ${s.status === "confirmed" && s.endsAt > now ? "border-[#b7cfe6] bg-[#e4eef8] hover:bg-[#d9e7f5]!" : "border-line bg-white"}`}>
                      <strong className="@max-2xl:row-span-3">{formatTime(s.startsAt)}</strong>
                      <PendingLink href={`/clinician/sessions/${s.id}`} className={`${tapLink} app-open min-h-0! break-words`}>{s.patientName}</PendingLink>
                      <span className="@max-2xl:col-start-2">{formatPlace(s)}</span>
                      <span className="@max-2xl:col-start-2"><News session={s} /></span>
                    </li>
                  ))}
                  {open > 0 && <li className="text-sm text-muted-foreground">{open} more free {open === 1 ? "time" : "times"}</li>}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
