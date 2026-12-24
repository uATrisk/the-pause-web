import type { CoordinatorSlotDto } from "@/lib/contracts";
import { addDays, dayMonth, indiaDate, longDay, weekday } from "@/lib/dates";
import { formatTime } from "@/lib/format";
import { PendingLink } from "../PendingLink";
import { PLACE } from "../words";

const DAYS = 7;
const chip = "relative inline-flex min-h-11 max-w-full max-sm:w-full items-center gap-x-2.5 rounded-xl px-3.5 max-sm:gap-x-2 max-sm:px-3 py-1.5 text-left leading-snug";
/** Under the times: the rest of the row is one big button that adds a time to that day. */
const wholeRow = "absolute inset-0 flex w-full cursor-pointer items-center gap-3 rounded-[inherit] px-4 text-accent transition-colors duration-200 hover:bg-[#f3f8fc] active:bg-[#e6f0f7] sm:px-5";
const PLACES = { clinic: "Clinic", online: "Online" };

function Plus() {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className="ml-auto size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>;
}

/** Seven days, one row each. White is free, blue is booked and says by whom. */
export function WeekTimes({ name, from, today, now, everyDay, sessions, slots, fresh, onChange, onAdd }: {
  /** Read out with each time, when more than one therapist is on the page. */
  name: string;
  from: string;
  today: string;
  now: string;
  /** Also the days without times. */
  everyDay: boolean;
  /** Where a booked session opens. */
  sessions: string;
  slots: CoordinatorSlotDto[];
  /** The times that were just added, shown in yellow for a moment. */
  fresh: (slot: CoordinatorSlotDto) => boolean;
  onChange: (slot: CoordinatorSlotDto) => void;
  /** Without a day: the person chooses one. */
  onAdd: (day?: string) => void;
}) {
  // Said once when it is the same for all, and on each time otherwise.
  const mixed = new Set(slots.map((s) => s.format)).size > 1;
  const forName = name && `, ${name}`;
  const days = Array.from({ length: DAYS }, (_, i) => addDays(from, i))
    .map((day) => ({ day, list: slots.filter((s) => indiaDate(s.startsAt) === day) }))
    .filter(({ list }) => everyDay || list.length > 0);
  return (
    <>
      <ul className="divide-y rounded-2xl border border-[#7d8fa0] bg-white *:first:rounded-t-[15px] *:last:rounded-b-[15px]">
        {days.map(({ day, list }) => (
          <li key={day} className="relative grid gap-x-6 gap-y-2 px-4 py-3 sm:grid-cols-[10rem_1fr] sm:px-5">
            {day >= today && (
              <button type="button" onClick={() => onAdd(day)} aria-label={`Add a time on ${longDay(day)}${forName}`} className={`${wholeRow} ${list.length > 0 ? "max-sm:items-start max-sm:pt-3" : ""}`}>
                <Plus />
              </button>
            )}
            <h3 className="pointer-events-none relative flex items-baseline gap-2 font-sans whitespace-nowrap text-base tracking-normal sm:min-h-11 sm:items-center">
              <strong className={day === today ? "text-accent" : ""}>{day === today ? "Today" : weekday(day)}</strong>
              <span className="text-muted-foreground">{dayMonth(day)}</span>
            </h3>
            {list.length === 0 ? <p className="pointer-events-none relative flex items-center text-muted-foreground max-sm:-mt-1.5">{day >= today ? "Add a time" : "No times"}</p> : (
              <ul className="pointer-events-none relative flex min-w-0 flex-wrap gap-2 max-sm:grid max-sm:grid-cols-2 sm:mr-10">
                {list.map((s) => {
                  // Read out in full, with the words that can be seen inside it.
                  const before = <span className="sr-only">{longDay(day)}, </span>;
                  const time = <strong className="shrink-0">{formatTime(s.startsAt)}</strong>;
                  const place = <span className={mixed ? "shrink-0 text-muted-foreground" : "sr-only"}>{PLACES[s.format]}</span>;
                  return (
                    <li key={s.id} className={`pointer-events-auto max-w-full min-w-0 ${s.session ? "max-sm:col-span-2" : ""}`}>
                      {s.session ? (
                        <PendingLink href={`${sessions}${s.session.bookingId}`} className={`${chip} bg-[#cfe3f4] transition-colors duration-200 hover:bg-[#bcd8ef]`}>
                          {before}{time} <span className="min-w-0 break-words">{s.session.patientName}</span>
                          <span className="sr-only">, {[PLACE[s.format].toLowerCase(), name].filter(Boolean).join(", ")}</span>
                        </PendingLink>
                      ) : s.booked ? (
                        <span className={`${chip} bg-[#cfe3f4]`}>{time} Paying now</span>
                      ) : s.startsAt <= now ? (
                        <span className={`${chip} px-1 text-muted-foreground`}>{time} Not booked</span>
                      ) : (
                        <button type="button" onClick={() => onChange(s)} className={`${chip} cursor-pointer border border-[#7d8fa0] bg-white transition-colors duration-200 hover:bg-[#f3f8fc] ${fresh(s) ? "just-added" : ""}`}>
                          <span className="sr-only">Change </span>{before}{time} {place}
                          {name && <span className="sr-only">, {name}</span>}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </li>
        ))}
        {!everyDay && (
          <li className="relative flex min-h-13 items-center px-4 sm:px-5">
            <button type="button" onClick={() => onAdd()} className={wholeRow}>
              <span className="text-muted-foreground">{slots.length === 0 ? "Add a time" : "Add on another day"}{name && <span className="sr-only">, {name}</span>}</span> <Plus />
            </button>
          </li>
        )}
      </ul>
      {slots.length > 0 && !mixed && <p className="mt-2.5 text-sm text-muted-foreground sm:px-1">All {PLACE[slots[0].format].toLowerCase()}</p>}
    </>
  );
}
