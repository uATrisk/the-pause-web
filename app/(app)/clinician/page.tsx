import type { Metadata } from "next";
import { BackLink } from "@/components/app/BackLink";
import { DeskDate } from "@/components/app/desk/DeskDate";
import { Empty } from "@/components/app/Empty";
import { Ink } from "@/components/app/Ink";
import { PageHeading } from "@/components/app/PageHeading";
import { PendingLink } from "@/components/app/PendingLink";
import { DayPicker } from "@/components/app/staff/DayPicker";
import { MyDay } from "@/components/app/staff/MyDay";
import { MAX_DAYS } from "@/components/app/staff/range";
import { RefreshOnReturn } from "@/components/app/staff/RefreshOnReturn";
import { WeekSessions } from "@/components/app/staff/WeekSessions";
import { RefreshWhenBack } from "@/components/phone/RefreshWhenBack";
import { tapLink, wide } from "@/components/app/styles";
import { addDays, daysBetween, daySpan, groupByDay, indiaDate, indiaToday, isDate, shortDay } from "@/lib/dates";
import { formatTime } from "@/lib/format";
import { getClinicianSchedule, getMyTimes, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "My schedule · The Pause" };

export default async function SchedulePage({ searchParams }: PageProps<"/clinician">) {
  await requireRole("clinician");
  const { show, week: asked } = await searchParams;
  const today = indiaToday();
  const now = new Date().toISOString();

  if (show === "past") {
    const sessions = (await getClinicianSchedule({ from: addDays(today, 1 - MAX_DAYS), to: addDays(today, -1) })).reverse();
    return (
      <>
        <PageHeading wide title="Past sessions" back={<BackLink href="/clinician" name="Back to my schedule">My schedule</BackLink>}>Last {MAX_DAYS - 1} days</PageHeading>
        <div className={wide}>
          <RefreshOnReturn />
          <RefreshWhenBack />
          {sessions.length === 0 ? <Empty sketch="notebook" title="No past sessions" /> : (
            <WeekSessions days={groupByDay(sessions).map(([day]) => day)} today={today} now={now} sessions={sessions} />
          )}
        </div>
      </>
    );
  }

  const week = isDate(asked) ? asked : today;
  // Today has its own page on the left, so the list beside it goes on from tomorrow.
  const first = week === today ? addDays(today, 1) : week;
  const last = addDays(week, 6);
  const [mine, sessions, { slots }, before] = await Promise.all([
    getClinicianSchedule({ from: today, to: today }), getClinicianSchedule({ from: first, to: last }),
    getMyTimes({ from: week, to: last }), getClinicianSchedule({ from: addDays(today, -20), to: addDays(today, -1) }),
  ]);
  const unrecorded = before.filter((s) => s.status === "confirmed" && s.endsAt <= now);
  const free = (day: string) => slots.filter((s) => !s.booked && s.startsAt > now && indiaDate(s.startsAt) === day).map((s) => s.startsAt);
  const freeToday = free(today);
  const days = Array.from({ length: daysBetween(first, last) + 1 }, (_, i) => addDays(first, i));
  return (
    <div className="grid min-[1100px]:min-h-[calc(100dvh-4.5rem)] min-[1100px]:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <RefreshOnReturn />
      <RefreshWhenBack />
      <section aria-label="Today" className="min-w-0 pb-2 min-[1100px]:border-r-[1.5px] min-[1100px]:border-primary">
        <div className="px-(--edge) pt-3 pb-6 min-[761px]:pt-10 min-[761px]:pb-8"><DeskDate day={today} today={today} /></div>
        {unrecorded.length > 0 && (
          <section aria-labelledby="unrecorded" className="app-yellow px-(--edge) py-3.5">
            <h2 id="unrecorded" className="font-sans text-base font-bold tracking-normal">What happened?</h2>
            <ul>
              {unrecorded.map((s) => (
                <li key={s.id} className="app-tap flex min-h-11 flex-wrap items-center justify-between gap-x-5 border-t border-[#1029492e] first:border-0">
                  <PendingLink href={`/clinician/sessions/${s.id}`} aria-label={`Record ${s.patientName}, ${shortDay(indiaDate(s.startsAt))}`} className="app-open break-words">{s.patientName}</PendingLink>
                  <span className="text-[0.95rem]">{shortDay(indiaDate(s.startsAt))}, {formatTime(s.startsAt)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {mine.length > 0 ? <MyDay sessions={mine} now={now} /> : (
          <div className="border-t px-(--edge) py-8">
            <Ink name="chair" className="h-24 w-auto" />
            <p className="mt-3 font-heading text-2xl tracking-[-0.04em]">Nothing booked today</p>
          </div>
        )}
        {freeToday.length > 0 && <p className="px-(--edge) py-4 text-muted-foreground">Still free today: {freeToday.map((at) => formatTime(at)).join(", ")}</p>}
      </section>
      <section aria-labelledby="days" className="min-w-0 px-(--edge) pt-6 pb-10 max-[1099px]:border-t-[1.5px] max-[1099px]:border-primary min-[1100px]:pt-10">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <h2 id="days" className="text-[1.9rem] leading-tight">{week === today ? "The next days" : daySpan(week, last)}</h2>
          <DayPicker slim path="/clinician" by="week" value={week} today={today} />
        </div>
        <WeekSessions days={days} today={today} now={now} sessions={sessions} free={free} />
        <p className="mt-4 flex flex-wrap gap-x-7">
          <PendingLink href="/clinician/times" className={tapLink}>Add free times</PendingLink>
          <PendingLink href="/clinician?show=past" className={tapLink}>See past sessions</PendingLink>
        </p>
      </section>
    </div>
  );
}
