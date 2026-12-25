import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { IntakeForm } from "@/components/app/account/IntakeForm";
import { BackLink } from "@/components/app/BackLink";
import { PageHeading } from "@/components/app/PageHeading";
import { PendingLink } from "@/components/app/PendingLink";
import { narrow, tapLink } from "@/components/app/styles";
import { getMyBooking, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "Only if you like · Questions from The Pause" };

export default async function IntakePage({ params }: PageProps<"/account/bookings/[id]/intake">) {
  await requireRole("patient");
  const booking = await getMyBooking((await params).id);
  if (!booking) notFound();
  const heading = <PageHeading title="Before your session" sketch="writing" back={<BackLink href={`/account/bookings/${booking.id}`} name="Back to this session">This session</BackLink>}>Completely optional. Answer what you like and skip the rest. Only your therapist reads it.</PageHeading>;
  const back = <PendingLink href={`/account/bookings/${booking.id}`} className={`${tapLink} mb-4 max-sm:hidden`}>Back to this session</PendingLink>;
  if (booking.status === "confirmed") {
    return <IntakeForm bookingId={booking.id} answered={booking.intakeSubmitted} heading={heading} back={back} />;
  }
  return (
    <>
      {heading}
      <div className={`${narrow} sm:pt-1 pb-14`}>
        {back}
        <p>The questions can be answered only for a confirmed session.</p>
      </div>
    </>
  );
}
