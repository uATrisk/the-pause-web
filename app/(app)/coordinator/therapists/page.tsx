import type { Metadata } from "next";
import { Empty } from "@/components/app/Empty";
import { PageHeading } from "@/components/app/PageHeading";
import { PendingLink } from "@/components/app/PendingLink";
import { Portrait } from "@/components/app/Portrait";
import { Applications } from "@/components/app/staff/Applications";
import { InviteTherapist } from "@/components/app/staff/InviteTherapist";
import { TherapistTag } from "@/components/app/staff/TherapistTag";
import { outlineButton, wide } from "@/components/app/styles";
import { getApplications, getStaffTherapists, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "Therapists — The Pause" };

export default async function TherapistsPage() {
  await requireRole("coordinator");
  const [{ therapists }, applications] = await Promise.all([getStaffTherapists(), getApplications()]);
  return (
    <>
      <PageHeading wide title="Therapists" />
      <div className={`${wide} pt-3 pb-12`}>
        <Applications rows={applications} />
        {therapists.length === 0 ? (
          <Empty sketch="chair" title="No therapists yet" />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {therapists.map((t) => (
              <li key={t.id}>
                <PendingLink
                  href={`/coordinator/therapists/${t.id}`}
                  className="relative flex h-full items-center gap-4 rounded-2xl border border-[#7d8fa0] bg-white p-3 transition-colors duration-200 hover:bg-[#f3f8fc]"
                >
                  <Portrait photoUrl={t.photoUrl} className="w-14" />
                  <span className="min-w-0 space-y-1.5">
                    <span className="block font-heading text-xl leading-tight tracking-[-0.04em] break-words">{t.name}</span>
                    <TherapistTag therapist={t} />
                  </span>
                </PendingLink>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-6 flex flex-wrap gap-3">
          <InviteTherapist />
          <PendingLink href="/coordinator/therapists/new" className={`${outlineButton} relative max-sm:w-full`}>Add one yourself</PendingLink>
        </div>
      </div>
    </>
  );
}
