import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeading } from "@/components/app/PageHeading";
import { Portrait } from "@/components/app/Portrait";
import { Availability } from "@/components/app/staff/Availability";
import { DayPicker } from "@/components/app/staff/DayPicker";
import { TherapistSettings } from "@/components/app/staff/TherapistSettings";
import { TherapistTag } from "@/components/app/staff/TherapistTag";
import { wide } from "@/components/app/styles";
import { addDays, indiaToday, isDate, mondayOf } from "@/lib/dates";
import { getSchedule, getStaffTherapists, loginCodesReachEveryone, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "Therapist — The Pause" };

/** One therapist: three settings, then their week with open and booked times. */
export default async function TherapistPage({ params, searchParams }: PageProps<"/coordinator/therapists/[id]">) {
  const me = await requireRole("coordinator");
  const [{ id }, { week: asked }] = await Promise.all([params, searchParams]);
  const { therapists, onlineEnabled } = await getStaffTherapists();
  const therapist = therapists.find((t) => t.id === id);
  if (!therapist) notFound();

  const today = indiaToday();
  const week = mondayOf(isDate(asked) ? asked : today);
  const slots = await getSchedule({ from: week, to: addDays(week, 6) }, id);
  const path = `/coordinator/therapists/${id}`;
  return (
    <>
      <PageHeading wide title={therapist.name} picture={<Portrait photoUrl={therapist.photoUrl} className="w-16 md:w-18" />}>
        <TherapistTag therapist={therapist} />
      </PageHeading>
      <div className={`${wide} grid gap-x-12 gap-y-8 pt-4 pb-12 lg:grid-cols-[19rem_1fr]`}>
        <TherapistSettings
          therapist={therapist}
          myEmail={me.email}
          codesReachEveryone={loginCodesReachEveryone()}
          testsStepAside={!therapist.isDemo && therapists.some((t) => t.isDemo && t.bookable)}
        />
        <section aria-labelledby="schedule" className="min-w-0">
          <h2 id="schedule" className="mb-3 text-2xl">Schedule</h2>
          <DayPicker
            path={path} param="week" value={week} step={7} today={mondayOf(today)}
            names={{ previous: "Previous week", next: "Next week", now: "Back to this week", pick: "Choose a week" }}
          />
          <Availability one path={path} week={week} today={today} now={new Date().toISOString()} therapists={[therapist]} onlineEnabled={onlineEnabled} slots={slots} />
        </section>
      </div>
    </>
  );
}
