import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Details } from "@/components/app/Details";
import { PageHeading } from "@/components/app/PageHeading";
import { PendingLink } from "@/components/app/PendingLink";
import { BookingActions } from "@/components/app/staff/BookingActions";
import { paymentText } from "@/components/app/staff/BookingList";
import { openableDays } from "@/components/app/staff/range";
import { StatusTag } from "@/components/app/StatusTag";
import { textLink } from "@/components/app/styles";
import { PLACE } from "@/components/app/words";
import { indiaDate } from "@/lib/dates";
import { formatDate, formatTime } from "@/lib/format";
import { getCoordinatorBookings, getCoordinatorSlots, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "Booking details — The Pause" };

export default async function BookingPage({ params }: PageProps<"/coordinator/bookings/[id]">) {
  await requireRole("coordinator");
  const { id } = await params;
  const { today, from, to } = openableDays();
  const booking = (await getCoordinatorBookings({ from, to })).find((b) => b.id === id);
  if (!booking) notFound();

  const now = new Date().toISOString();
  const openSlots =
    booking.status === "confirmed"
      ? (await getCoordinatorSlots({ from: today, to })).filter(
          (s) => !s.booked && s.startsAt > now && s.therapistId === booking.therapistId && s.format === booking.format
        )
      : [];

  return (
    <>
      <PageHeading wide title={booking.patientName}>
        <span className="flex flex-wrap items-center gap-3">
          {booking.reference} <StatusTag status={booking.status} short />
        </span>
      </PageHeading>
      <div className="mx-auto max-w-6xl px-5 py-6">
        <PendingLink href={`/coordinator?day=${indiaDate(booking.startsAt)}`} className={`${textLink} relative inline-flex min-h-11 items-center`}>
          See this day
        </PendingLink>
        <div className="mt-3 grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="space-y-8">
            <section>
              <h2 className="mb-3 text-2xl">Session</h2>
              <Details
                items={[
                  ["Date", formatDate(booking.startsAt)],
                  ["Time", `${formatTime(booking.startsAt)} to ${formatTime(booking.endsAt)}`],
                  ["Therapist", booking.therapistName],
                  ["Place", PLACE[booking.format]],
                  ["Payment", paymentText(booking)],
                  ["Private questions", booking.intakeSubmitted ? "Answered" : "Not answered"],
                ]}
              />
            </section>
            <section>
              <h2 className="mb-3 text-2xl">Contact</h2>
              <Details
                items={[
                  ["Mobile", <a key="tel" className={textLink} href={`tel:${booking.patientPhone}`}>{booking.patientPhone}</a>],
                  ["Email", <a key="mail" className={textLink} href={`mailto:${booking.patientEmail}`}>{booking.patientEmail}</a>],
                ]}
              />
            </section>
          </div>
          <BookingActions booking={booking} openSlots={openSlots} now={now} />
        </div>
      </div>
    </>
  );
}
