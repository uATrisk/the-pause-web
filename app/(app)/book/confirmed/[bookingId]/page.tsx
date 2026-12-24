import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/app/AppShell";
import { CallClinic } from "@/components/app/CallClinic";
import { Details } from "@/components/app/Details";
import { Ink } from "@/components/app/Ink";
import { PageHeading } from "@/components/app/PageHeading";
import { PendingLink } from "@/components/app/PendingLink";
import { narrow, outlineButton, panel, primaryButton, textLink } from "@/components/app/styles";
import { CLINIC_MAPS_HREF, CLINIC_STREET_ADDRESS } from "@/content/site";
import { formatDate, formatPlace, formatTime } from "@/lib/format";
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
        <div className={`${narrow} sm:pt-5 pb-14 text-lg`}>
          <p>If you have just paid, please don’t pay again. We may still be checking it. <CallClinic before="If this does not change soon, call us on" />.</p>
          <PendingLink href={`/account/bookings/${booking.id}`} className={`${primaryButton} relative mt-6`}>See this booking</PendingLink>
        </div>
      </AppShell>
    );
  }
  return (
    <AppShell role="patient">
      <PageHeading title="Your session is confirmed" >We’ve emailed you the details.</PageHeading>
      <div className={`${narrow} sm:pt-3 pb-14`}>
        <Ink
          name={booking.format === "clinic" ? "relief" : booking.audioOnly ? "walking" : "sofa"}
          className="mx-auto mb-5 h-44 w-auto max-w-full md:h-60"
        />
        <Details
          items={[
            ["Therapist", booking.therapist.name],
            ["Date", formatDate(booking.startsAt)],
            ["Time", `${formatTime(booking.startsAt)} to ${formatTime(booking.endsAt)}`],
            ["Where", booking.format === "clinic"
              ? <a key="map" className={textLink} href={CLINIC_MAPS_HREF} target="_blank" rel="noopener noreferrer">{CLINIC_STREET_ADDRESS}</a>
              : formatPlace(booking)],
            ["Reference", booking.reference],
          ]}
        />
        {booking.format === "online" && <p className="mt-4">Join from My profile, from {JOIN_EARLY_MINUTES} minutes before.{booking.audioOnly && " Keep your camera off."}</p>}
        <div className={`${panel} mt-7`}>
          <h2 className="text-2xl">One last thing</h2>
          <p className="mt-1 mb-5">A few private questions. Only your therapist reads your answers.</p>
          <PendingLink href={`/account/bookings/${booking.id}/intake`} className={`${primaryButton} relative`}>
            {booking.intakeSubmitted ? "Change my answers" : "Answer the questions"}
          </PendingLink>
        </div>
        <div className="app-rows mt-6 flex flex-wrap gap-3">
          <a href={`/account/bookings/${booking.id}/calendar`} className={outlineButton} download>Add to my calendar</a>
          <PendingLink href="/account" className={`${outlineButton} relative`}>My profile</PendingLink>
        </div>
      </div>
    </AppShell>
  );
}
