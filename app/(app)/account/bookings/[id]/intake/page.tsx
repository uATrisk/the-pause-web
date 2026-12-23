import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { IntakeForm } from "@/components/app/account/IntakeForm";
import { PageHeading } from "@/components/app/PageHeading";
import { PendingLink } from "@/components/app/PendingLink";
import { textLink } from "@/components/app/styles";
import { getMyBooking, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "Before your session — The Pause" };

export default async function IntakePage({ params }: PageProps<"/account/bookings/[id]/intake">) {
  await requireRole("patient");
  const booking = await getMyBooking((await params).id);
  if (!booking) notFound();
  return (
    <>
      <PageHeading title="Before your session" sketch="notebook">Only your therapist reads your answers.</PageHeading>
      <div className="mx-auto max-w-[42.5rem] px-5 py-6">
        <PendingLink href={`/account/bookings/${booking.id}`} className={`${textLink} relative mb-4 inline-flex min-h-11 items-center`}>Back to this session</PendingLink>
        {booking.status === "confirmed" ? (
          <IntakeForm bookingId={booking.id} answered={booking.intakeSubmitted} />
        ) : (
          <p>The questions can be answered only for a confirmed session.</p>
        )}
      </div>
    </>
  );
}
