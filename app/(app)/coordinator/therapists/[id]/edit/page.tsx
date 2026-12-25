import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/app/BackLink";
import { PageHeading } from "@/components/app/PageHeading";
import { TherapistForm } from "@/components/app/staff/TherapistForm";
import { wide } from "@/components/app/styles";
import { getStaffTherapists, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "Change a therapist · Admin · The Pause" };

export default async function EditTherapistPage({ params }: PageProps<"/coordinator/therapists/[id]/edit">) {
  await requireRole("coordinator");
  const { id } = await params;
  const { topics, therapists } = await getStaffTherapists();
  const therapist = therapists.find((t) => t.id === id);
  if (!therapist) notFound();
  return (
    <>
      <PageHeading wide title={therapist.name} back={<BackLink href={`/coordinator/therapists/${id}`} name={`Back to ${therapist.name}`}>Back</BackLink>} />
      <div className={`${wide} pb-10 sm:pt-3`}><div className="max-w-[46rem] sm:rounded-2xl sm:border sm:border-line sm:bg-white sm:p-7">
        <TherapistForm topics={topics} therapist={therapist} />
      </div></div>
    </>
  );
}
