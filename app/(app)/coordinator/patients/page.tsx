import type { Metadata } from "next";
import { PageHeading } from "@/components/app/PageHeading";
import { PatientSearch } from "@/components/app/staff/PatientSearch";
import { wide } from "@/components/app/styles";
import { getPatients, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "Patients · Admin · The Pause" };

export default async function PatientsPage() {
  await requireRole("coordinator");
  const first = await getPatients();
  return (
    <>
      <PageHeading wide title="Patients" />
      <div className={`${wide} pb-10 sm:pt-3`}><PatientSearch first={first} /></div>
    </>
  );
}
