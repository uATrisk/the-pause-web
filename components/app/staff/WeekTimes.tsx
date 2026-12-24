import type { CoordinatorSlotDto } from "@/lib/contracts";
import { addDays, indiaDate, longDay, shortDay } from "@/lib/dates";
import { formatTime } from "@/lib/format";
import { PendingLink } from "../PendingLink";
import { PLACE } from "../words";

const tile = "flex min-h-14 w-full flex-col justify-center rounded-xl px-3 py-1.5 text-left leading-tight";
const PLACES = { clinic: "Clinic", online: "Online" };

/** Small tiles in days: white is open, blue is booked. Seven columns on a laptop. */
export function WeekTimes({ name, week, today, now, sessions, slots, onChange, onAdd }: {
  /** Read out with each time, when more than one therapist is on the page. */
  name: string;
  week: string;
  today: string;
  now: string;
  /** Where a booked session opens. */
  sessions: string;
  slots: CoordinatorSlotDto[];
  onChange: (slot: CoordinatorSlotDto) => void;
  onAdd?: (day: string) => void;
}) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i))
    .map((day) => ({ day, list: slots.filter((s) => indiaDate(s.startsAt) === day) }));
  const canAdd = (day: string) => onAdd !== undefined && day >= today;
  if (days.every(({ day, list }) => list.length === 0 && !canAdd(day))) {
    return <p className="px-3 py-4 text-muted-foreground">No times this week.</p>;
  }
  return (
    <ul className="mt-3 grid gap-x-3 gap-y-5 lg:grid-cols-7">
      {days.map(({ day, list }) => (
        <li key={day} className={list.length === 0 && !canAdd(day) ? "max-lg:hidden" : ""}>
          <h3 className={`font-sans text-sm font-bold ${day === today ? "text-accent" : ""}`}>{shortDay(day)}{day === today && ", today"}</h3>
          <ul className="mt-1.5 grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2 lg:grid-cols-1">
            {list.map((s) => {
              // Read out in full, with the words on the tile inside it.
              const before = <span className="sr-only">{longDay(day)}, </span>;
              const after = <span className="sr-only">, {[s.session && PLACE[s.format].toLowerCase(), name].filter(Boolean).join(", ")}</span>;
              return (
                <li key={s.id} className="min-w-0">
                  {s.session ? (
                    <PendingLink href={`${sessions}${s.session.bookingId}`} className={`${tile} relative bg-[#cfe3f4] transition-colors duration-200 hover:bg-[#bcd8ef]`}>
                      {before}<strong>{formatTime(s.startsAt)}</strong>
                      <span className="line-clamp-2 max-w-full text-sm leading-snug break-words">{s.session.patientName}</span>{after}
                    </PendingLink>
                  ) : s.booked || s.startsAt <= now ? (
                    <span className={`${tile} ${s.booked ? "bg-[#cfe3f4]" : "bg-[#e8ecf0] text-muted-foreground"}`}>
                      <strong>{formatTime(s.startsAt)}</strong>
                      <span className="text-sm">{s.booked ? "Paying now" : "Not booked"}</span>
                    </span>
                  ) : (
                    <button type="button" onClick={() => onChange(s)} className={`${tile} cursor-pointer border border-[#7d8fa0] bg-white transition-colors duration-200 hover:bg-[#f3f8fc]`}>
                      <span className="sr-only">Change </span>{before}<strong>{formatTime(s.startsAt)}</strong>
                      <span className="text-sm text-muted-foreground">{PLACES[s.format]}</span>{name && after}
                    </button>
                  )}
                </li>
              );
            })}
            {canAdd(day) && (
              <li>
                <button type="button" onClick={() => onAdd!(day)} className={`${tile} cursor-pointer items-center border border-dashed border-[#7d8fa0] font-bold transition-colors duration-200 hover:bg-secondary`}>
                  <span><span aria-hidden="true">+ </span>Add<span className="sr-only"> a time on {longDay(day)}</span></span>
                </button>
              </li>
            )}
          </ul>
        </li>
      ))}
    </ul>
  );
}
