import type { Metadata } from "next";
import { AppShell } from "@/components/app/AppShell";
import { BookingFlow } from "@/components/app/booking/BookingFlow";
import { CallClinic } from "@/components/app/CallClinic";
import { PageHeading } from "@/components/app/PageHeading";
import { PendingLink } from "@/components/app/PendingLink";
import { narrow, primaryButton } from "@/components/app/styles";
import { HOME } from "@/components/app/words";
import { BOOKING_OPEN } from "@/lib/flags";
import { getBookingOptions, getCurrentUser } from "@/server/queries";

export const metadata: Metadata = { title: "Find your hour · Book a session at The Pause" };

export default async function BookPage({ searchParams }: PageProps<"/book">) {
  if (!BOOKING_OPEN) {
    return (
      <AppShell role={null}>
        <PageHeading title="Online booking is not open yet" sketch="clock" />
        <p className={`${narrow} sm:pt-5 pb-14 text-lg`}><CallClinic before="To arrange a session, call us on" />.</p>
      </AppShell>
    );
  }
  const [options, user, { therapist }] = await Promise.all([getBookingOptions(), getCurrentUser(), searchParams]);
  if (user && !user.areas.includes("patient")) {
    return (
      <AppShell role={user.role}>
        <PageHeading title="Booking needs a patient login" sketch="door">You are logged in as a therapist.</PageHeading>
        <div className={`${narrow} sm:pt-5 pb-14`}>
          <p className="mb-5 text-lg">To book for yourself, log out first, then use a different email.</p>
          <PendingLink className={`${primaryButton} relative`} href={HOME[user.role]}>Back to my work</PendingLink>
        </div>
      </AppShell>
    );
  }
  return (
    <AppShell role={user ? "patient" : null} bar={false}>
      <BookingFlow options={options} user={user} wanted={typeof therapist === "string" ? therapist : null} />
    </AppShell>
  );
}
