import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BookingChanges } from "@/components/app/account/BookingChanges";
import { HeldPayment } from "@/components/app/account/HeldPayment";
import { JoinSession } from "@/components/app/account/JoinSession";
import { CallClinic } from "@/components/app/CallClinic";
import { Details } from "@/components/app/Details";
import { BackLink } from "@/components/app/BackLink";
import { PageHeading } from "@/components/app/PageHeading";
import { PendingLink } from "@/components/app/PendingLink";
import { SoundChoice } from "@/components/app/SoundChoice";
import { StatusText } from "@/components/app/StatusText";
import { narrow, outlineButton, primaryButton, tapLink, textLink } from "@/components/app/styles";
import { PAYMENT } from "@/components/app/words";
import { CLINIC_MAPS_HREF, CLINIC_STREET_ADDRESS } from "@/content/site";
import type { PatientBookingDto } from "@/lib/contracts";
import { formatDate, formatDateTime, formatFee, formatPlace, formatTime } from "@/lib/format";
import { CHANGE_CUTOFF_HOURS } from "@/lib/policy";
import { getMyBooking, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "Session details — The Pause" };

function ChangeRule({ booking: b, over }: { booking: PatientBookingDto; over: boolean }) {
  if (b.status !== "confirmed" || over) return null;
  if (!b.canCancel) return <p>Less than {CHANGE_CUTOFF_HOURS} hours to go. <CallClinic before="To change this session, call us on" />.</p>;
  return (
    <p className="text-muted-foreground">
      Free to cancel until {formatDateTime(b.changesCloseAt)}.
      {!b.canReschedule && <> <CallClinic before="To change the time again, call us on" />.</>}
    </p>
  );
}

export default async function MyBookingPage({ params }: PageProps<"/account/bookings/[id]">) {
  await requireRole("patient");
  const b = await getMyBooking((await params).id);
  if (!b) notFound();
  const now = new Date().toISOString();
  const over = b.endsAt <= now;
  const done = over && b.status === "confirmed";
  const live = b.status === "confirmed" && !over;

  return (
    <>
      <PageHeading title={formatDate(b.startsAt)} back={<BackLink href="/account" name="Back to my profile">My profile</BackLink>}>
        {formatTime(b.startsAt)} to {formatTime(b.endsAt)}
        {!done && <span className="block"><StatusText status={b.status} /></span>}
      </PageHeading>
      <div className={`${narrow} space-y-7 sm:pt-1 pb-14`}>
        <PendingLink href="/account" className={`${tapLink} max-sm:hidden`}>Back to my profile</PendingLink>
        {b.status === "held" && b.holdExpiresAt && b.payment && (
          <HeldPayment bookingId={b.id} holdExpiresAt={b.holdExpiresAt} amountPaise={b.payment.amountPaise} now={now} />
        )}
        {live && b.format === "online" && <JoinSession bookingId={b.id} audioOnly={b.audioOnly} startsAt={b.startsAt} endsAt={b.endsAt} now={now} />}
        <Details
          items={[
            ["Therapist", b.therapist.name],
            ["Where", b.format === "clinic"
              ? <a key="map" className={textLink} href={CLINIC_MAPS_HREF} target="_blank" rel="noopener noreferrer">{CLINIC_STREET_ADDRESS}</a>
              : live ? <SoundChoice key="sound" bookingId={b.id} audioOnly={b.audioOnly} /> : formatPlace(b)],
            ["Payment", b.payment ? `${PAYMENT[b.payment.status]}, ${formatFee(b.payment.amountPaise)}` : "Arranged with the clinic"],
            ["Reference", b.reference],
          ]}
        />
        {b.payment?.paidAt && <PendingLink href={`/account/bookings/${b.id}/receipt`} className={`${tapLink} max-sm:hidden`}>See the receipt</PendingLink>}
        {live && (
          <div>
            <PendingLink href={`/account/bookings/${b.id}/intake`} className={`${b.intakeSubmitted ? outlineButton : primaryButton} relative`}>
              {b.intakeSubmitted ? "Change my answers" : "Answer a few questions first"}
            </PendingLink>
            <p className="mt-2 text-muted-foreground max-sm:text-center">Only your therapist reads your answers.</p>
          </div>
        )}
        <BookingChanges booking={b}>
          {b.payment?.paidAt && <PendingLink href={`/account/bookings/${b.id}/receipt`} className={`${outlineButton} relative sm:hidden`}>See the receipt</PendingLink>}
          {live && <a href={`/account/bookings/${b.id}/calendar`} className={outlineButton} download>Add to my calendar</a>}
        </BookingChanges>
        {!live && b.status !== "held" && (
          <PendingLink href={`/book?therapist=${b.therapist.slug}`} className={`${primaryButton} relative`}>Book with {b.therapist.name} again</PendingLink>
        )}
        <ChangeRule booking={b} over={over} />
      </div>
    </>
  );
}
