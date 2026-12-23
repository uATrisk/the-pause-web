import type { Metadata } from "next";
import { Empty } from "@/components/app/Empty";
import { PageHeading } from "@/components/app/PageHeading";
import { PendingLink } from "@/components/app/PendingLink";
import { MAX_DAYS, onDay } from "@/components/app/staff/range";
import { RefreshOnReturn } from "@/components/app/staff/RefreshOnReturn";
import { SessionList } from "@/components/app/staff/SessionList";
import { textLink } from "@/components/app/styles";
import { addDays, groupByDay, indiaDate, indiaToday, longDay } from "@/lib/dates";
import type { ClinicianSessionDto } from "@/lib/contracts";
import { getClinicianSchedule, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "My schedule — The Pause" };

const heading = "rounded-lg bg-secondary px-3 py-2 text-lg";

function Days({ sessions }: { sessions: ClinicianSessionDto[] }) {
  return groupByDay(sessions).map(([day, items]) => (
    <section key={day} aria-label={longDay(day)} className="mt-6">
      <h2 className={heading}>{longDay(day)}</h2>
      <SessionList sessions={items} />
    </section>
  ));
}

export default async function SchedulePage({ searchParams }: PageProps<"/clinician">) {
  await requireRole("clinician");
  const past = (await searchParams).show === "past";
  const today = indiaToday();
  const link = `${textLink} relative inline-flex min-h-11 items-center`;

  if (past) {
    const sessions = await getClinicianSchedule({ from: addDays(today, 1 - MAX_DAYS), to: addDays(today, -1) });
    return (
      <>
        <PageHeading wide sketch="notebook" title="Past sessions">The last {MAX_DAYS - 1} days, newest first</PageHeading>
        <div className="mx-auto max-w-6xl px-5 py-6">
          <RefreshOnReturn />
          <PendingLink href="/clinician" className={link}>Today and coming up</PendingLink>
          {sessions.length === 0 ? <Empty sketch="notebook" title="No past sessions" /> : <Days sessions={sessions.reverse()} />}
        </div>
      </>
    );
  }

  const all = await getClinicianSchedule({ from: addDays(today, -20), to: addDays(today, MAX_DAYS - 21) });
  const unrecorded = all.filter((s) => s.status === "confirmed" && indiaDate(s.startsAt) < today);
  const now = all.filter(onDay(today));
  const later = all.filter((s) => indiaDate(s.startsAt) > today);
  return (
    <>
      <PageHeading wide sketch="calendar" title="My schedule">Times are in India time</PageHeading>
      <div className="mx-auto max-w-6xl px-5 py-6">
        <RefreshOnReturn />
        <section aria-label="Today">
          <h2 className={heading}>Today, {longDay(today)}</h2>
          {now.length === 0 ? <p className="px-3 py-4 text-muted-foreground">No sessions today.</p> : <SessionList sessions={now} />}
        </section>
        {unrecorded.length > 0 && (
          <section aria-labelledby="unrecorded" className="mt-6">
            <h2 id="unrecorded" className="rounded-lg bg-[#fff0a5] px-3 py-2 text-lg">Record what happened ({unrecorded.length})</h2>
            {groupByDay(unrecorded).map(([day, items]) => (
              <div key={day} className="mt-3">
                <h3 className="font-sans font-bold">{longDay(day)}</h3>
                <SessionList sessions={items} />
              </div>
            ))}
          </section>
        )}
        {later.length > 0 ? <Days sessions={later} /> : <Empty sketch="cup" title="Nothing else coming up" />}
        <p className="mt-8"><PendingLink href="/clinician?show=past" className={link}>See past sessions</PendingLink></p>
      </div>
    </>
  );
}
