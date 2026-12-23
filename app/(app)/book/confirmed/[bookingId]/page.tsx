import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/app/AppShell";
import { CallClinic } from "@/components/app/CallClinic";
import { Details } from "@/components/app/Details";
import { PageHeading } from "@/components/app/PageHeading";
import { PendingLink } from "@/components/app/PendingLink";
import { outlineButton, primaryButton } from "@/components/app/styles";
import { PLACE } from "@/components/app/words";
import { CLINIC_MAPS_HREF, CLINIC_STREET_ADDRESS } from "@/content/site";
import { formatDate, formatTime } from "@/lib/format";
import { JOIN_EARLY_MINUTES } from "@/lib/policy";
import { getMyBooking, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "Your booking — The Pause" };

export default async function ConfirmedPage({ params }: PageProps<"/book/confirmed/[bookingId]">) {
  await requireRole("patient");
  const booking = await getMyBooking((await params).bookingId);
  if (!booking) notFound();

  if (booking.status !== "confirmed") {
    return (
      <AppShell role="patient">
        <PageHeading title="This booking is not confirmed" sketch="clock" />
        <div className="mx-auto max-w-[42.5rem] px-5 py-10 text-lg">
          <p>If you have just paid, please don’t pay again. We may still be checking it. <CallClinic before="If this does not change soon, call us on" />.</p>
          <PendingLink href={`/account/bookings/${booking.id}`} className={`${primaryButton} relative mt-6`}>See this booking</PendingLink>
        </div>
      </AppShell>
    );
  }
  return (
    <AppShell role="patient">
      <PageHeading title="Your session is confirmed" sketch="cup">We have emailed you the details.</PageHeading>
      <div className="mx-auto max-w-[42.5rem] px-5 py-10">
        <Details
          items={[
            ["Reference", booking.reference],
            ["Therapist", booking.therapist.name],
            ["Date", formatDate(booking.startsAt)],
            ["Time", `${formatTime(booking.startsAt)} to ${formatTime(booking.endsAt)}, India time`],
            ["Place", booking.format === "clinic"
              ? <a key="map" className="underline underline-offset-4" href={CLINIC_MAPS_HREF} target="_blank" rel="noopener noreferrer">{CLINIC_STREET_ADDRESS}</a>
              : `${PLACE.online}. Join from My sessions, from ${JOIN_EARLY_MINUTES} minutes before the start.`],
          ]}
        />
        <div className="mt-10 rounded-2xl bg-[#e8f1f9] p-6">
          <h2 className="text-2xl">One last thing</h2>
          <p className="mt-1 mb-5">Please answer a few private questions before your session. Only your therapist reads them.</p>
          <PendingLink href={`/account/bookings/${booking.id}/intake`} className={`${primaryButton} relative`}>
            {booking.intakeSubmitted ? "Change my answers" : "Answer the questions"}
          </PendingLink>
        </div>
        <PendingLink href="/account" className={`${outlineButton} relative mt-6`}>My sessions</PendingLink>
      </div>
    </AppShell>
  );
}
