import type { CoordinatorSlotDto } from "@/lib/contracts";
import { addDays, indiaDate, longDay, startsMonth } from "@/lib/dates";
import { formatTime } from "@/lib/format";
import { DayName } from "../desk/DayName";
import { PendingLink } from "../PendingLink";
import { PLACE } from "../words";

const DAYS = 7;
const chip = "relative inline-flex min-h-11 max-w-full items-center max-[359px]:flex-wrap gap-x-2.5 rounded-md px-3.5 max-sm:gap-x-2 max-sm:px-3 py-1.5 text-left leading-snug";
/** Under the times: the rest of the row is one big button that adds a time to that day. */
const wholeRow = "absolute inset-0 flex w-full cursor-pointer items-center gap-3 text-accent transition-colors duration-200 hover:bg-[#f4f7fe] active:bg-[#eaf0fd]";
const PLACES = { clinic: "Clinic", online: "Online" };

function Plus() {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className="ml-auto size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>;
}

/** Seven days, one row each. An outline is free, blue is booked and says by whom, and pale once it is over. */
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
      <ul className="desk-list divide-y">
        {days.map(({ day, list }, i) => (
          <li key={day} className="relative grid grid-cols-[5.6rem_1fr] gap-x-3 py-3.5 sm:grid-cols-[8rem_1fr] sm:py-4">
            {day >= today && (
              <button type="button" onClick={() => onAdd(day)} aria-label={`Add a time on ${longDay(day)}${forName}`} className={`${wholeRow} ${list.length > 0 ? "max-sm:items-start max-sm:pt-5" : ""}`}>
                <Plus />
              </button>
            )}
            <DayName day={day} today={today} month={startsMonth(days.map((d) => d.day), i, today)} className="pointer-events-none relative pt-1.5" />
            {list.length === 0 ? <p className="pointer-events-none relative flex min-h-11 items-center text-muted-foreground">{day >= today ? "Add a time" : "No times"}</p> : (
              <ul className="pointer-events-none relative mr-9 flex min-w-0 flex-wrap gap-2 sm:mr-10">
                {list.map((s) => {
                  // Read out in full, with the words that can be seen inside it.
                  const before = <span className="sr-only">{longDay(day)}, </span>;
                  const time = <strong className="shrink-0">{formatTime(s.startsAt)}</strong>;
                  const place = <span className={mixed ? "shrink-0 text-muted-foreground" : "sr-only"}>{PLACES[s.format]}</span>;
                  return (
                    <li key={s.id} className="pointer-events-auto max-w-full min-w-0">
                      {s.session ? (
                        <PendingLink href={`${sessions}${s.session.bookingId}`} className={`${chip} transition-colors duration-200 ${s.endsAt <= now ? "bg-[#e8eef7] text-[#33465f] hover:bg-[#dce6f4]" : "bg-accent text-white hover:bg-[#1b38a3]"}`}>
                          {before}{time} <span className="min-w-0 break-words max-[359px]:basis-full">{s.session.patientName}</span>
                          <span className="sr-only">, {[PLACE[s.format].toLowerCase(), name].filter(Boolean).join(", ")}</span>
                        </PendingLink>
                      ) : s.booked ? (
                        <span className={`${chip} bg-secondary`}>{time} Paying now</span>
                      ) : s.startsAt <= now ? (
                        <span className={`${chip} px-1 text-muted-foreground`}>{time} Not booked</span>
                      ) : (
                        <button type="button" onClick={() => onChange(s)} className={`${chip} cursor-pointer border-[1.5px] border-[#8fa1b6] bg-white transition-colors duration-200 hover:border-accent hover:text-accent ${fresh(s) ? "just-added" : ""}`}>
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
          <li className="relative flex min-h-14 items-center">
            <button type="button" onClick={() => onAdd()} className={wholeRow}>
              <span className="text-muted-foreground">{slots.length === 0 ? "Add a time" : "Add on another day"}{name && <span className="sr-only">, {name}</span>}</span> <Plus />
            </button>
          </li>
        )}
      </ul>
      {slots.length > 0 && !mixed && <p className="mt-2.5 text-muted-foreground">All {PLACE[slots[0].format].toLowerCase()}</p>}
    </>
  );
}
