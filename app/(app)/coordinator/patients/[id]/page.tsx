import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/app/BackLink";
import { Figures, Panel } from "@/components/app/desk/Panel";
import { PageHeading } from "@/components/app/PageHeading";
import { BookingList } from "@/components/app/staff/BookingList";
import { ChangePatient } from "@/components/app/staff/ChangePatient";
import { textLink, wide } from "@/components/app/styles";
import { dayMonth, indiaDate, shortDay, yearIfFar } from "@/lib/dates";
import { formatDate, formatFee, formatPhone, formatTime } from "@/lib/format";
import { getPatient, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "Patient · Admin · The Pause" };

/** One patient: how to reach them, their sessions and what they paid. Never what they wrote. */
export default async function PatientPage({ params }: PageProps<"/coordinator/patients/[id]">) {
  await requireRole("coordinator");
  const patient = await getPatient(decodeURIComponent((await params).id));
  if (!patient) notFound();
  const now = new Date().toISOString();
  const coming = patient.bookings.filter((b) => b.endsAt > now && (b.status === "confirmed" || b.status === "held")).reverse();
  const before = patient.bookings.filter((b) => !coming.includes(b));
  const when = (b: { startsAt: string }) => {
    const day = indiaDate(b.startsAt);
    return `${shortDay(day)}${yearIfFar(day)}, ${formatTime(b.startsAt)}`;
  };
  const missed = [patient.missed > 0 && `${patient.missed} missed`, patient.cancelled > 0 && `${patient.cancelled} cancelled`].filter(Boolean).join(", ");
  return (
    <>
      <PageHeading
        wide title={patient.name} back={<BackLink href="/coordinator/patients" name="Back to patients">Patients</BackLink>}
        actions={<ChangePatient id={patient.id} name={patient.name} phone={formatPhone(patient.phone)} />}
      >
        <span className="flex flex-wrap gap-x-5">
          <a className={textLink} href={`tel:${patient.phone}`}>{formatPhone(patient.phone)}</a>
          <a className={`${textLink} break-all`} href={`mailto:${patient.email}`}>{patient.email}</a>
        </span>
      </PageHeading>
      <div className={`${wide} grid gap-5 pb-10 sm:pt-3`}>
        <Figures
          items={[
            { name: "Sessions", value: patient.sessions, more: missed || "None missed or cancelled" },
            { name: "Next session", value: patient.next ? dayMonth(indiaDate(patient.next)) : "None", more: patient.next && formatTime(patient.next) },
            { name: "Paid in all", value: formatFee(patient.paidPaise), more: patient.refundedPaise > 0 ? `${formatFee(patient.refundedPaise)} given back, not counted` : undefined },
            { name: "Patient since", value: dayMonth(indiaDate(patient.since)), more: patient.last ? `Last session on ${formatDate(patient.last)}` : "No session yet" },
          ]}
        />
        {coming.length > 0 && <Panel id="coming" title="Coming up" flush><div className="pt-2"><BookingList box={false} when={when} bookings={coming} /></div></Panel>}
        <Panel id="before" title="Past and cancelled" flush>
          <div className="pt-2">
            {before.length > 0 ? <BookingList box={false} when={when} bookings={before} /> : <p className="border-t px-5 py-6 text-muted-foreground">Nothing yet</p>}
          </div>
        </Panel>
      </div>
    </>
  );
}
