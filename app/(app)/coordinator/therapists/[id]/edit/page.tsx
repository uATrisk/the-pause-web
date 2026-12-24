import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeading } from "@/components/app/PageHeading";
import { TherapistForm } from "@/components/app/staff/TherapistForm";
import { narrow } from "@/components/app/styles";
import { getStaffTherapists, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "Change a therapist — The Pause" };

export default async function EditTherapistPage({ params }: PageProps<"/coordinator/therapists/[id]/edit">) {
  await requireRole("coordinator");
  const { id } = await params;
  const { topics, therapists } = await getStaffTherapists();
  const therapist = therapists.find((t) => t.id === id);
  if (!therapist) notFound();
  return (
    <>
      <PageHeading title={therapist.name} />
      <div className={`${narrow} pt-3 pb-14`}>
        <TherapistForm topics={topics} therapist={therapist} />
      </div>
    </>
  );
}
