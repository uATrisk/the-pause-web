import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/app/AppShell";
import { CallClinic } from "@/components/app/CallClinic";
import { AddToCalendar } from "@/components/app/account/AddToCalendar";
import { QuestionsCard } from "@/components/app/account/QuestionsCard";
import { Ink } from "@/components/app/Ink";
import { PageHeading } from "@/components/app/PageHeading";
import { PendingLink } from "@/components/app/PendingLink";
import { narrow, primaryButton, tapLink } from "@/components/app/styles";
import { indiaDate, longDay } from "@/lib/dates";
import { formatPlace, formatTime } from "@/lib/format";
import { JOIN_EARLY_MINUTES } from "@/lib/policy";
import { getClinic, getMyBooking, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "See you soon · Your session at The Pause" };

export default async function ConfirmedPage({ params }: PageProps<"/book/confirmed/[bookingId]">) {
  const me = await requireRole("patient");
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
  const clinic = await getClinic();
  return (
    <AppShell role="patient">
      <div className={`${narrow} pt-3 pb-14 sm:pt-8`}>
        <div className="text-center">
          <Ink name={booking.format === "clinic" ? "relief" : booking.audioOnly ? "walking" : "sofa"} className="mx-auto h-24 w-auto sm:h-36" />
          <h1 tabIndex={-1} className="mt-3 text-[clamp(1.85rem,8.4vw,2.1rem)] leading-[1.08] md:text-5xl">Your session is confirmed</h1>
          <p className="mt-2 text-muted-foreground sm:text-lg">We’ve emailed you the details.</p>
        </div>
        <section aria-label="Your session" className="mt-6 rounded-3xl border border-line bg-white px-5 py-6 text-center sm:px-8 sm:py-8">
          <p className="font-heading text-[1.7rem] leading-[1.1] tracking-[-0.04em] sm:text-3xl">{longDay(indiaDate(booking.startsAt))}</p>
          <p className="mt-1.5 text-lg font-bold">{formatTime(booking.startsAt)} to {formatTime(booking.endsAt)}</p>
          <p className="mt-1.5 break-words">with {booking.therapist.name}</p>
          <div className="mt-4 border-t pt-4 leading-snug">
            {booking.format === "clinic" ? (
              <>
                <p>{clinic.address}</p>
                <a className={tapLink} href={clinic.mapsLink} target="_blank" rel="noopener noreferrer">Open in Google Maps</a>
              </>
            ) : (
              <>
                <p>{formatPlace(booking)}</p>
                <p className="mt-1 text-muted-foreground">Join from My profile, from {JOIN_EARLY_MINUTES} minutes before.{booking.audioOnly && " Keep your camera off."}</p>
              </>
            )}
            <p className="mt-1 text-sm text-muted-foreground">Reference {booking.reference}</p>
          </div>
        </section>
        <div className="mt-5 flex flex-wrap justify-center gap-3"><AddToCalendar booking={booking} email={me.email} main /></div>
        <div className="mt-9"><QuestionsCard booking={booking} /></div>
        <p className="mt-5 text-center"><PendingLink href="/account" className={tapLink}>My profile</PendingLink></p>
      </div>
    </AppShell>
  );
}
