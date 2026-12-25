import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/app/BackLink";
import { PageHeading } from "@/components/app/PageHeading";
import { AnswerApplication } from "@/components/app/staff/AnswerApplication";
import { TherapistForm } from "@/components/app/staff/TherapistForm";
import { wide } from "@/components/app/styles";
import { getApplication, getStaffTherapists, loginCodesReachEveryone, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "Check a new therapist · Admin · The Pause" };

/** What a new therapist sent. The admin changes anything, then approves, asks for a change or declines. */
export default async function CheckTherapistPage({ params }: PageProps<"/coordinator/therapists/forms/[id]">) {
  await requireRole("coordinator");
  const { id } = await params;
  const [application, { topics, therapists }] = await Promise.all([getApplication(id), getStaffTherapists()]);
  if (!application) notFound();
  return (
    <>
      <PageHeading wide title={application.name} back={<BackLink href="/coordinator/therapists" name="Back to therapists">Therapists</BackLink>}>Read it, then approve.</PageHeading>
      <div className={`${wide} pb-10 sm:pt-3`}><div className="max-w-[46rem] sm:rounded-2xl sm:border sm:border-line sm:bg-white sm:p-7">
        <TherapistForm
          topics={topics} application={application} codesReachEveryone={loginCodesReachEveryone()}
          testsStepAside={therapists.some((t) => t.isDemo && t.bookable)}
        />
        <AnswerApplication id={application.id} name={application.name} />
      </div></div>
    </>
  );
}
