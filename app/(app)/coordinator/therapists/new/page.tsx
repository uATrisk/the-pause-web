import type { Metadata } from "next";
import { PageHeading } from "@/components/app/PageHeading";
import { TherapistForm } from "@/components/app/staff/TherapistForm";
import { narrow } from "@/components/app/styles";
import { getStaffTherapists, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "Add a therapist — The Pause" };

export default async function NewTherapistPage() {
  await requireRole("coordinator");
  const { topics } = await getStaffTherapists();
  return (
    <>
      <PageHeading title="Add a therapist" />
      <div className={`${narrow} pt-3 pb-14`}>
        <TherapistForm topics={topics} />
      </div>
    </>
  );
}
