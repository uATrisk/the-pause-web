import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/app/BackLink";
import { PageHeading } from "@/components/app/PageHeading";
import { Portrait } from "@/components/app/Portrait";
import { Availability } from "@/components/app/staff/Availability";
import { ReviewProfile } from "@/components/app/staff/ReviewProfile";
import { TherapistSettings } from "@/components/app/staff/TherapistSettings";
import { TherapistTag } from "@/components/app/staff/TherapistTag";
import { wide } from "@/components/app/styles";
import { addDays, indiaToday, isDate } from "@/lib/dates";
import { isSiteIndexable } from "@/lib/env";
import { appUrl } from "@/server/core/env";
import { getSchedule, getStaffTherapists, getWaitingEdit, loginCodesReachEveryone, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "Therapist · Admin · The Pause" };

/** One therapist: who it is, what is still missing, the settings, then their next days with open and booked times. */
export default async function TherapistPage({ params, searchParams }: PageProps<"/coordinator/therapists/[id]">) {
  const me = await requireRole("coordinator");
  const [{ id }, { week: asked }] = await Promise.all([params, searchParams]);
  const { therapists, topics, onlineEnabled } = await getStaffTherapists();
  const therapist = therapists.find((t) => t.id === id);
  if (!therapist) notFound();

  const today = indiaToday();
  const week = isDate(asked) ? asked : today;
  const [slots, edit] = await Promise.all([getSchedule({ from: week, to: addDays(week, 6) }, id), getWaitingEdit(id)]);
  const path = `/coordinator/therapists/${id}`;
  return (
    <>
      <PageHeading wide title={therapist.name} picture={<Portrait photoUrl={therapist.photoUrl} className="w-20 md:w-24" />} back={<BackLink href="/coordinator/therapists" name="Back to therapists">Therapists</BackLink>}>
        <p>{therapist.title}</p>
        <TherapistTag therapist={therapist} />
      </PageHeading>
      <div className={`${wide} grid gap-6 pb-10 sm:pt-4`}>
        <ReviewProfile therapist={therapist} edit={edit} topics={topics} />
        <TherapistSettings
          therapist={therapist}
          myEmail={me.email}
          codesReachEveryone={loginCodesReachEveryone()}
          testsStepAside={therapists.some((t) => t.id !== id && t.isDemo && t.bookable)}
          siteIsPublic={isSiteIndexable()}
          realShown={therapists.some((t) => t.id !== id && !t.isDemo && t.published)}
          onlineEnabled={onlineEnabled} today={today} loginPage={`${appUrl()}/login`}
        />
        <section aria-labelledby="schedule" className="min-w-0">
          <h2 id="schedule" className="mb-3 text-[1.5rem]">Schedule</h2>
          <Availability one path={path} week={week} today={today} now={new Date().toISOString()} therapists={[therapist]} onlineEnabled={onlineEnabled} slots={slots} />
        </section>
      </div>
    </>
  );
}
