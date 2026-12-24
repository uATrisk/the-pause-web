import type { CoordinatorSlotDto } from "@/lib/contracts";
import { addDays, dayMonth, indiaDate, longDay, weekday } from "@/lib/dates";
import { formatTime } from "@/lib/format";
import { PendingLink } from "../PendingLink";
import { PLACE } from "../words";

const DAYS = 7;
const chip = "relative inline-flex min-h-11 max-w-full items-center gap-x-2.5 rounded-xl px-3.5 py-1.5 text-left leading-snug";
const PLACES = { clinic: "Clinic", online: "Online" };

/** Seven days, one row each. White is free, blue is booked and says by whom. */
export function WeekTimes({ name, from, today, now, everyDay, sessions, slots, onChange }: {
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
  onChange: (slot: CoordinatorSlotDto) => void;
}) {
  if (slots.length === 0) return <p className="rounded-2xl border border-[#7d8fa0] bg-white px-4 py-4 text-muted-foreground sm:px-5">No times in these 7 days</p>;
  // Said once when it is the same for all, and on each time otherwise.
  const mixed = new Set(slots.map((s) => s.format)).size > 1;
  const days = Array.from({ length: DAYS }, (_, i) => addDays(from, i))
    .map((day) => ({ day, list: slots.filter((s) => indiaDate(s.startsAt) === day) }))
    .filter(({ list }) => everyDay || list.length > 0);
  return (
    <>
      <ul className="divide-y rounded-2xl border border-[#7d8fa0] bg-white">
        {days.map(({ day, list }) => (
          <li key={day} className="grid gap-x-6 gap-y-2 px-4 py-3 sm:grid-cols-[10rem_1fr] sm:px-5">
            <h3 className="flex items-baseline gap-2 font-sans whitespace-nowrap text-base tracking-normal sm:min-h-11 sm:items-center">
              <strong className={day === today ? "text-accent" : ""}>{day === today ? "Today" : weekday(day)}</strong>
              <span className="text-muted-foreground">{dayMonth(day)}</span>
            </h3>
            {list.length === 0 ? <p className="flex items-center text-muted-foreground">No times</p> : (
              <ul className="flex min-w-0 flex-wrap gap-2">
                {list.map((s) => {
                  // Read out in full, with the words that can be seen inside it.
                  const before = <span className="sr-only">{longDay(day)}, </span>;
                  const time = <strong className="shrink-0">{formatTime(s.startsAt)}</strong>;
                  const place = <span className={mixed ? "shrink-0 text-muted-foreground" : "sr-only"}>{PLACES[s.format]}</span>;
                  return (
                    <li key={s.id} className="max-w-full min-w-0">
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
                        <button type="button" onClick={() => onChange(s)} className={`${chip} cursor-pointer border border-[#7d8fa0] transition-colors duration-200 hover:bg-[#f3f8fc]`}>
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
      </ul>
      {!mixed && <p className="mt-2.5 px-1 text-sm text-muted-foreground">All {PLACE[slots[0].format].toLowerCase()}</p>}
    </>
  );
}
