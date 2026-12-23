import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BookingChanges } from "@/components/app/account/BookingChanges";
import { JoinSession } from "@/components/app/account/JoinSession";
import { CallClinic } from "@/components/app/CallClinic";
import { Details } from "@/components/app/Details";
import { PageHeading } from "@/components/app/PageHeading";
import { PendingLink } from "@/components/app/PendingLink";
import { StatusTag } from "@/components/app/StatusTag";
import { outlineButton, textLink } from "@/components/app/styles";
import { PAYMENT, PLACE } from "@/components/app/words";
import { CLINIC_MAPS_HREF, CLINIC_STREET_ADDRESS } from "@/content/site";
import type { PatientBookingDto } from "@/lib/contracts";
import { formatDate, formatDateTime, formatFee, formatTime } from "@/lib/format";
import { CHANGE_CUTOFF_HOURS } from "@/lib/policy";
import { getMyBooking, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "Session details — The Pause" };

function ChangeRule({ booking: b, over }: { booking: PatientBookingDto; over: boolean }) {
  if (b.status !== "confirmed" || over) return null;
  if (!b.canCancel) {
    return <p>This session starts in less than {CHANGE_CUTOFF_HOURS} hours, so it can’t be changed here. <CallClinic before="If you need help, call us on" />.</p>;
  }
  return (
    <p>
      You can cancel for free until {formatDateTime(b.changesCloseAt)}.
      {!b.canReschedule && <> You have already changed the time as often as you can online. <CallClinic before="To change it again, call us on" />.</>}
    </p>
  );
}

export default async function MyBookingPage({ params }: PageProps<"/account/bookings/[id]">) {
  await requireRole("patient");
  const b = await getMyBooking((await params).id);
  if (!b) notFound();
  const now = new Date().toISOString();
  const over = b.endsAt <= now;
  const live = b.status === "confirmed" && !over;

  return (
    <>
      <PageHeading title={formatDate(b.startsAt)}>
        <span className="flex flex-wrap items-center gap-3">{formatTime(b.startsAt)} <StatusTag status={b.status} /></span>
      </PageHeading>
      <div className="mx-auto max-w-[42.5rem] space-y-8 px-5 py-6">
        <PendingLink href="/account" className={`${textLink} relative inline-flex min-h-11 items-center`}>All my sessions</PendingLink>
        {b.status === "held" && b.holdExpiresAt && (
          <p>We are keeping this time until {formatTime(b.holdExpiresAt)}. If you have paid, please don’t pay again. This page changes once the payment is checked.</p>
        )}
        {live && b.format === "online" && <JoinSession bookingId={b.id} startsAt={b.startsAt} endsAt={b.endsAt} now={now} />}
        <Details
          items={[
            ["Reference", b.reference],
            ["Therapist", b.therapist.name],
            ["Time", `${formatTime(b.startsAt)} to ${formatTime(b.endsAt)}, India time`],
            ["Place", b.format === "clinic"
              ? <a key="map" className="underline underline-offset-4" href={CLINIC_MAPS_HREF} target="_blank" rel="noopener noreferrer">{CLINIC_STREET_ADDRESS}</a>
              : PLACE.online],
            ...(b.payment ? [["Payment", `${PAYMENT[b.payment.status]}, ${formatFee(b.payment.amountPaise)}`] as [string, string]] : []),
          ]}
        />
        {live && (
          <section aria-labelledby="before">
            <h2 id="before" className="mb-1 text-2xl">Before your session</h2>
            <p className="mb-4">{b.intakeSubmitted ? "You have answered the private questions." : "Please answer a few private questions. Only your therapist reads them."}</p>
            <PendingLink href={`/account/bookings/${b.id}/intake`} className={`${outlineButton} relative`}>
              {b.intakeSubmitted ? "Change my answers" : "Answer the questions"}
            </PendingLink>
          </section>
        )}
        <BookingChanges booking={b} />
        <ChangeRule booking={b} over={over} />
      </div>
    </>
  );
}
