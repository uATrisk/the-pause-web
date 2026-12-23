import type { Metadata } from "next";
import { AppShell } from "@/components/app/AppShell";
import { BookingFlow } from "@/components/app/booking/BookingFlow";
import { CallClinic } from "@/components/app/CallClinic";
import { PageHeading } from "@/components/app/PageHeading";
import { PendingLink } from "@/components/app/PendingLink";
import { primaryButton } from "@/components/app/styles";
import { HOME } from "@/components/app/words";
import { BOOKING_OPEN } from "@/lib/flags";
import { getBookingOptions, getCurrentUser } from "@/server/queries";

export const metadata: Metadata = { title: "Book a session — The Pause" };

export default async function BookPage() {
  if (!BOOKING_OPEN) {
    return (
      <AppShell role={null}>
        <PageHeading title="Online booking is not open yet" sketch="calendar" />
        <p className="mx-auto max-w-[42.5rem] px-5 py-10 text-lg"><CallClinic before="To arrange a session, call us on" />.</p>
      </AppShell>
    );
  }
  const [options, user] = await Promise.all([getBookingOptions(), getCurrentUser()]);
  if (user && user.role !== "patient") {
    return (
      <AppShell role={user.role}>
        <PageHeading title="Booking needs a patient login" sketch="door">You are logged in as clinic staff.</PageHeading>
        <div className="mx-auto max-w-[42.5rem] px-5 py-10">
          <p className="mb-5 text-lg">To book for yourself, log out first, then use a different email.</p>
          <PendingLink className={`${primaryButton} relative`} href={HOME[user.role]}>Back to my work</PendingLink>
        </div>
      </AppShell>
    );
  }
  return (
    <AppShell role={user ? "patient" : null}>
      <BookingFlow options={options} user={user} />
    </AppShell>
  );
}
