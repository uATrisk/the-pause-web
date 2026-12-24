import type { Metadata } from "next";
import Link from "next/link";
import { SessionRows } from "@/components/app/account/SessionRows";
import { Empty } from "@/components/app/Empty";
import { PageHeading } from "@/components/app/PageHeading";
import { narrow, primaryButton } from "@/components/app/styles";
import type { PatientBookingDto } from "@/lib/contracts";
import { getMyBookings, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "My sessions — The Pause" };

/** Newest first from the backend. Coming sessions read better soonest first. */
function split(bookings: PatientBookingDto[], now = Date.now()) {
  const coming = (b: PatientBookingDto) => (b.status === "confirmed" || b.status === "held") && Date.parse(b.endsAt) > now;
  return { upcoming: bookings.filter(coming).reverse(), past: bookings.filter((b) => !coming(b)) };
}

export default async function AccountPage() {
  await requireRole("patient");
  const { upcoming, past } = split(await getMyBookings());
  const bookButton = <Link href="/book" prefetch={false} className={`${primaryButton} max-sm:w-full`}>Book a session</Link>;
  return (
    <>
      <PageHeading title="My sessions" sketch="calendar" />
      <div className={`${narrow} pt-5 pb-14`}>
        {upcoming.length === 0 && past.length === 0 ? (
          <Empty sketch="cup" title="No sessions yet">
            <p className="mb-5">When you book, your sessions show here.</p>
            {bookButton}
          </Empty>
        ) : (
          <>
            <section aria-labelledby="upcoming">
              <h2 id="upcoming" className="text-2xl">Coming up</h2>
              {upcoming.length > 0 ? <SessionRows bookings={upcoming} remind /> : <p className="py-3 text-muted-foreground">Nothing booked right now.</p>}
            </section>
            <div className="mt-4">{bookButton}</div>
            {past.length > 0 && (
              <section aria-labelledby="past" className="mt-10">
                <h2 id="past" className="text-2xl">Earlier</h2>
                <SessionRows bookings={past} />
              </section>
            )}
          </>
        )}
      </div>
    </>
  );
}
