import type { Metadata } from "next";
import { Empty } from "@/components/app/Empty";
import { BackLink } from "@/components/app/BackLink";
import { PageHeading } from "@/components/app/PageHeading";
import { PendingLink } from "@/components/app/PendingLink";
import { MAX_DAYS, onDay } from "@/components/app/staff/range";
import { RefreshOnReturn } from "@/components/app/staff/RefreshOnReturn";
import { SessionList } from "@/components/app/staff/SessionList";
import { RefreshWhenBack } from "@/components/phone/RefreshWhenBack";
import { bar, tapLink, wide } from "@/components/app/styles";
import { addDays, groupByDay, indiaDate, indiaToday, longDay } from "@/lib/dates";
import type { ClinicianSessionDto } from "@/lib/contracts";
import { getClinicianSchedule, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "My schedule — The Pause" };

function Days({ sessions }: { sessions: ClinicianSessionDto[] }) {
  return groupByDay(sessions).map(([day, items]) => (
    <section key={day} aria-label={longDay(day)} className="mt-6">
      <h2 className={bar}>{longDay(day)}</h2>
      <SessionList sessions={items} />
    </section>
  ));
}

export default async function SchedulePage({ searchParams }: PageProps<"/clinician">) {
  await requireRole("clinician");
  const past = (await searchParams).show === "past";
  const today = indiaToday();

  if (past) {
    const sessions = await getClinicianSchedule({ from: addDays(today, 1 - MAX_DAYS), to: addDays(today, -1) });
    return (
      <>
        <PageHeading wide title="Past sessions" back={<BackLink href="/clinician" name="Back to my schedule">My schedule</BackLink>}>Last {MAX_DAYS - 1} days</PageHeading>
        <div className={`${wide} sm:pt-4 pb-12`}>
          <RefreshOnReturn />
        <RefreshWhenBack />
          <PendingLink href="/clinician" className={`${tapLink} max-sm:hidden`}>Today and coming up</PendingLink>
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
      <PageHeading wide title="My schedule" />
      <div className={`${wide} sm:pt-4 pb-12`}>
        <RefreshOnReturn />
        <RefreshWhenBack />
        <section aria-label="Today">
          <h2 className={bar}>Today, {longDay(today)}</h2>
          {now.length === 0 ? <p className="sm:px-3 sm:py-4 text-muted-foreground">No sessions today.</p> : <SessionList sessions={now} />}
        </section>
        {unrecorded.length > 0 && (
          <section aria-labelledby="unrecorded" className="mt-6">
            <h2 id="unrecorded" className={bar}>Record what happened ({unrecorded.length})</h2>
            {groupByDay(unrecorded).map(([day, items]) => (
              <div key={day} className="mt-3">
                <h3 className="font-sans font-bold">{longDay(day)}</h3>
                <SessionList sessions={items} />
              </div>
            ))}
          </section>
        )}
        {later.length > 0 ? <Days sessions={later} /> : (
          <Empty sketch="chair" title="Nothing else coming up">
            <PendingLink href="/clinician/times" className={tapLink}>Add times you’re free</PendingLink>
          </Empty>
        )}
        <p className="app-rows mt-8"><PendingLink href="/clinician?show=past" className={tapLink}>See past sessions</PendingLink></p>
      </div>
    </>
  );
}
