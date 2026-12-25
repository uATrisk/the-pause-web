import type { OverviewDto } from "@/lib/contracts";
import { dayMonth, indiaDate, indiaToday, shortDay, weekday } from "@/lib/dates";
import { formatTime } from "@/lib/format";
import { Panel } from "../desk/Panel";
import { PendingLink } from "../PendingLink";
import { Portrait } from "../Portrait";
import { tapLink } from "../styles";

const many = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** Seven days, one bar each: how full the clinic is, and how much can still be booked. */
export function WeekAhead({ week }: { week: OverviewDto["week"] }) {
  const most = Math.max(1, ...week.map((d) => d.sessions));
  return (
    <Panel id="week" title="Next 7 days" flush>
      <ul className="pb-1">
        {week.map(({ date, sessions, free }, i) => (
          <li key={date} className="app-tap grid min-h-11 grid-cols-[6.25rem_1fr_auto] items-center gap-3 px-5 py-1">
            <PendingLink href={i === 0 ? "/coordinator" : `/coordinator?day=${date}`} className={`${tapLink} app-open min-h-0! font-normal!`}>
              {i === 0 ? "Today" : shortDay(date)}
              <span className="sr-only">: {many(sessions, "session")}, {free} free</span>
            </PendingLink>
            <span aria-hidden="true" className="flex items-center gap-2">
              {sessions > 0 && <span className="h-3 min-w-1.5 rounded-r-[4px] bg-accent" style={{ width: `calc((100% - 2rem) * ${sessions / most})` }} />}
              <strong className="tabular-nums">{sessions}</strong>
            </span>
            <span aria-hidden="true" className="text-sm text-muted-foreground tabular-nums">{free === 0 ? "none free" : `${free} free`}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function nextFree(at: string | null) {
  if (!at) return "No free times";
  const day = indiaDate(at);
  const today = indiaToday();
  const days = (Date.parse(day) - Date.parse(today)) / 86_400_000;
  return `Next free ${days === 0 ? "today" : days < 7 ? weekday(day) : dayMonth(day)}, ${formatTime(at)}`;
}

export function TherapistsNow({ therapists }: { therapists: OverviewDto["therapists"] }) {
  if (therapists.length === 0) return null;
  return (
    <Panel id="therapists" title="Therapists" flush>
      <ul className="divide-y">
        {therapists.map((t) => (
          <li key={t.id} className="app-tap flex items-center gap-3.5 px-5 py-2.5">
            <Portrait photoUrl={t.photoUrl} className="w-10 rounded-lg!" />
            <span className="min-w-0">
              <PendingLink href={`/coordinator/therapists/${t.id}`} className={`${tapLink} app-open min-h-0! break-words`}>{t.name}</PendingLink>
              <span className="block text-sm text-muted-foreground">{nextFree(t.nextFree)}</span>
              <span className="block text-sm text-muted-foreground">Next 7 days: {many(t.sessions, "session")}, {t.free} free</span>
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
