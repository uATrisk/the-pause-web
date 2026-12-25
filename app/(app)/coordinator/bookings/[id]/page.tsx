import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Details } from "@/components/app/Details";
import { BackLink } from "@/components/app/BackLink";
import { Panel } from "@/components/app/desk/Panel";
import { Standing } from "@/components/app/desk/Standing";
import { PageHeading } from "@/components/app/PageHeading";
import { PendingLink } from "@/components/app/PendingLink";
import { BookingActions } from "@/components/app/staff/BookingActions";
import { paymentText } from "@/components/app/staff/BookingList";
import { ClinicPayment } from "@/components/app/staff/ClinicPayment";
import { happened, moved } from "@/components/app/staff/happened";
import { MAX_DAYS } from "@/components/app/staff/range";
import { SoundChoice } from "@/components/app/SoundChoice";
import { tapLink, textLink, wide } from "@/components/app/styles";
import { addDays, indiaDate, indiaToday } from "@/lib/dates";
import { formatDate, formatDateTime, formatPhone, formatPlace, formatTime } from "@/lib/format";
import { getCoordinatorBooking, getCoordinatorSlots, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "Booking · Admin · The Pause" };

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
  const paidOnline = booking.paidAt !== null;
  const took = ["confirmed", "completed", "no_show"].includes(booking.status);

  return (
    <>
      <PageHeading wide title={booking.patientName} back={<BackLink href="/coordinator/bookings" name="Back to bookings">Bookings</BackLink>}>
        <span className="flex flex-wrap items-center gap-x-4"><span>{booking.reference}</span><Standing status={booking.status} /></span>
      </PageHeading>
      <div className={`${wide} pb-10 sm:pt-3`}>
        <div className="grid gap-5 min-[1100px]:grid-cols-[1fr_1fr] min-[1100px]:items-start">
          <div className="grid min-w-0 gap-5">
            <Panel id="session" title="Session" aside={<PendingLink href={`/coordinator?day=${indiaDate(booking.startsAt)}`} className={tapLink}>See this day</PendingLink>}>
              <Details
                items={[
                  ["Date", formatDate(booking.startsAt)],
                  ["Time", `${formatTime(booking.startsAt)} to ${formatTime(booking.endsAt)}`],
                  ["Therapist", <PendingLink key="who" className={textLink} href={`/coordinator/therapists/${booking.therapistId}`}>{booking.therapistName}</PendingLink>],
                  ["Where", booking.format === "online" && booking.status === "confirmed" && booking.endsAt > now
                    ? <SoundChoice key="sound" staff bookingId={booking.id} audioOnly={booking.audioOnly} />
                    : formatPlace(booking)],
                ]}
              />
              <div className="border-t py-3">
                <h3 className="font-sans font-bold tracking-normal">{booking.topics.length > 1 ? "Topics" : "Topic"}</h3>
                <ul className="mt-1 text-muted-foreground">
                  {booking.topics.map((topic) => <li key={topic} className="break-words">{topic}</li>)}
                  {booking.ownWords && <li>In their own words. Only the therapist can read them.</li>}
                </ul>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-6 border-t pt-3">
                <h3 className="font-sans font-bold tracking-normal">Private questions</h3>
                <p className="text-muted-foreground">{booking.intakeSubmitted ? "Answered" : "Not answered"}</p>
              </div>
            </Panel>
            <Panel id="patient" title="Patient" aside={<PendingLink href={`/coordinator/patients/${booking.patientId}`} className={tapLink}>All bookings and payments</PendingLink>}>
              <Details
                items={[
                  ["Mobile", <a key="tel" className={textLink} href={`tel:${booking.patientPhone}`}>{formatPhone(booking.patientPhone)}</a>],
                  ["Email", <a key="mail" className={textLink} href={`mailto:${booking.patientEmail}`}>{booking.patientEmail}</a>],
                ]}
              />
            </Panel>
          </div>
          <div className="grid min-w-0 gap-5">
            <BookingActions booking={booking} openSlots={openSlots} now={now} />
            <Panel id="payment" title="Payment">
              <Details
                items={[
                  ["Payment", paymentText(booking)],
                  ...(booking.paidAt ? [["Paid online on", formatDateTime(booking.paidAt)] as [string, string]] : []),
                  ...(booking.refundedAt ? [["Refunded on", formatDateTime(booking.refundedAt)] as [string, string]] : []),
                  ...(booking.paidAt && booking.paymentId ? [["Payment number", <span key="n" className="break-all">{booking.paymentId}{booking.isTest && " (test)"}</span>] as [string, React.ReactNode]] : []),
                ]}
              />
              {!paidOnline && took && <div className="border-t pt-4"><ClinicPayment booking={booking} /></div>}
            </Panel>
            <Panel id="history" title="What happened so far">
              <ol className="divide-y">
                {booking.events.map((event, i) => (
                  <li key={i} className="grid gap-x-5 py-2.5 sm:grid-cols-[1fr_auto]">
                    <span>
                      <strong>{happened(event.kind)}</strong>
                      {moved(event) && <span className="block text-sm text-muted-foreground">{moved(event)}</span>}
                    </span>
                    <span className="text-sm text-muted-foreground sm:text-right">{formatDateTime(event.at)}{event.who && <span className="block break-all">{event.who}</span>}</span>
                  </li>
                ))}
              </ol>
            </Panel>
          </div>
        </div>
      </div>
    </>
  );
}
