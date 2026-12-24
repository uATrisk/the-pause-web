import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Details } from "@/components/app/Details";
import { BackLink } from "@/components/app/BackLink";
import { PageHeading } from "@/components/app/PageHeading";
import { PendingLink } from "@/components/app/PendingLink";
import { BookingActions } from "@/components/app/staff/BookingActions";
import { paymentText } from "@/components/app/staff/BookingList";
import { MAX_DAYS } from "@/components/app/staff/range";
import { SoundChoice } from "@/components/app/SoundChoice";
import { StatusText } from "@/components/app/StatusText";
import { tapLink, textLink, wide } from "@/components/app/styles";
import { addDays, indiaDate, indiaToday } from "@/lib/dates";
import { formatDate, formatPhone, formatPlace, formatTime } from "@/lib/format";
import { getCoordinatorBooking, getCoordinatorSlots, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "Booking details — The Pause" };

export default async function BookingPage({ params }: PageProps<"/coordinator/bookings/[id]">) {
  await requireRole("coordinator");
  const { id } = await params;
  const booking = await getCoordinatorBooking(id);
  if (!booking) notFound();

  const now = new Date().toISOString();
  const today = indiaToday();
  const openSlots =
    booking.status === "confirmed"
      ? (await getCoordinatorSlots({ from: today, to: addDays(today, MAX_DAYS - 1) })).filter(
          (s) => !s.booked && s.startsAt > now && s.therapistId === booking.therapistId && s.format === booking.format
        )
      : [];

  return (
    <>
      <PageHeading wide title={booking.patientName} back={<BackLink href="/coordinator/bookings" name="Back to bookings">Bookings</BackLink>}>
        {booking.reference}, <StatusText status={booking.status} short />
      </PageHeading>
      <div className={`${wide} sm:pt-1 pb-12`}>
        <div className="app-rows max-sm:mb-4">
          <PendingLink href={`/coordinator?day=${indiaDate(booking.startsAt)}`} className={tapLink}>See this day</PendingLink>
        </div>
        <div className="mt-2 grid gap-10 lg:grid-cols-2 lg:gap-16">
          <Details
            items={[
              ["Date", formatDate(booking.startsAt)],
              ["Time", `${formatTime(booking.startsAt)} to ${formatTime(booking.endsAt)}`],
              ["Therapist", booking.therapistName],
              ["Where", booking.format === "online" && booking.status === "confirmed" && booking.endsAt > now
                ? <SoundChoice key="sound" staff bookingId={booking.id} audioOnly={booking.audioOnly} />
                : formatPlace(booking)],
              ["Payment", paymentText(booking)],
              ["Private questions", booking.intakeSubmitted ? "Answered" : "Not answered"],
              ["Mobile", <a key="tel" className={textLink} href={`tel:${booking.patientPhone}`}>{formatPhone(booking.patientPhone)}</a>],
              ["Email", <a key="mail" className={textLink} href={`mailto:${booking.patientEmail}`}>{booking.patientEmail}</a>],
            ]}
          />
          <BookingActions booking={booking} openSlots={openSlots} now={now} />
        </div>
      </div>
    </>
  );
}
