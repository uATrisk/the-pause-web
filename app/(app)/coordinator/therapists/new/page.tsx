import type { Metadata } from "next";
import { BackLink } from "@/components/app/BackLink";
import { PageHeading } from "@/components/app/PageHeading";
import { TherapistForm } from "@/components/app/staff/TherapistForm";
import { wide } from "@/components/app/styles";
import { getStaffTherapists, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "Add a therapist · Admin · The Pause" };

export default async function NewTherapistPage() {
  await requireRole("coordinator");
  const { topics } = await getStaffTherapists();
  return (
    <>
      <PageHeading wide title="Add a therapist" back={<BackLink href="/coordinator/therapists" name="Back to therapists">Therapists</BackLink>} />
      <div className={wide}><div className="max-w-[46rem]">
        <TherapistForm topics={topics} />
      </div></div>
    </>
  );
}
