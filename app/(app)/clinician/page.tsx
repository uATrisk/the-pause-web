import type { Metadata } from "next";
import { BackLink } from "@/components/app/BackLink";
import { Empty } from "@/components/app/Empty";
import { PageHeading } from "@/components/app/PageHeading";
import { PendingLink } from "@/components/app/PendingLink";
import { DayPicker } from "@/components/app/staff/DayPicker";
import { MAX_DAYS } from "@/components/app/staff/range";
import { RefreshOnReturn } from "@/components/app/staff/RefreshOnReturn";
import { WeekSessions } from "@/components/app/staff/WeekSessions";
import { RefreshWhenBack } from "@/components/phone/RefreshWhenBack";
import { tapLink, wide } from "@/components/app/styles";
import { addDays, groupByDay, indiaDate, indiaToday, isDate, shortDay } from "@/lib/dates";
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
        <div className={`${wide} pb-10 sm:pt-3`}>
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
  const [sessions, { slots }, before] = await Promise.all([
    getClinicianSchedule({ from: week, to: addDays(week, 6) }), getMyTimes({ from: week, to: addDays(week, 6) }),
    getClinicianSchedule({ from: addDays(today, -20), to: today }),
  ]);
  const unrecorded = before.filter((s) => s.status === "confirmed" && s.endsAt <= now);
  const free = (day: string) => slots.filter((s) => !s.booked && s.startsAt > now && indiaDate(s.startsAt) === day).length;
  const booked = sessions.filter((s) => s.status === "confirmed" || s.status === "completed").length;
  return (
    <>
      <PageHeading wide title="My schedule">
        {booked === 0 ? "No sessions in these 7 days" : booked === 1 ? "1 session in these 7 days" : `${booked} sessions in these 7 days`}
      </PageHeading>
      <div className={`${wide} grid gap-5 pb-10 sm:pt-3`}>
        <RefreshOnReturn />
        <RefreshWhenBack />
        {unrecorded.length > 0 && (
          <section aria-labelledby="unrecorded" className="overflow-hidden rounded-2xl border border-[#e3cd83] bg-white">
            <h2 id="unrecorded" className="app-yellow px-5 py-3 text-[1.35rem] leading-tight">Record what happened ({unrecorded.length})</h2>
            <div className="divide-y">
              {unrecorded.map((s) => (
                <p key={s.id} className="app-tap flex flex-wrap gap-x-5 px-5 py-2.5">
                  <span className="w-44 text-muted-foreground">{shortDay(indiaDate(s.startsAt))}, {formatTime(s.startsAt)}</span>
                  <PendingLink href={`/clinician/sessions/${s.id}`} aria-label={`Record ${s.patientName}, ${shortDay(indiaDate(s.startsAt))}`} className={`${tapLink} app-open min-h-0! break-words`}>{s.patientName}</PendingLink>
                </p>
              ))}
            </div>
          </section>
        )}
        <DayPicker path="/clinician" by="week" value={week} today={today} />
        <WeekSessions days={Array.from({ length: 7 }, (_, i) => addDays(week, i))} today={today} now={now} sessions={sessions} free={free} />
        <p className="flex flex-wrap gap-x-6">
          <PendingLink href="/clinician?show=past" className={tapLink}>See past sessions</PendingLink>
          <PendingLink href="/clinician/times" className={tapLink}>Add times you’re free</PendingLink>
        </p>
      </div>
    </>
  );
}
