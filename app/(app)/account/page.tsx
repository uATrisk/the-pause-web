import type { Metadata } from "next";
import Link from "next/link";
import { ProfileCard } from "@/components/app/account/ProfileCard";
import { ComingSessions, PastSessions, SessionNow } from "@/components/app/account/SessionRows";
import { Ink } from "@/components/app/Ink";
import { PageHeading } from "@/components/app/PageHeading";
import { RefreshAt } from "@/components/app/RefreshAt";
import { InstallRow } from "@/components/phone/InstallRow";
import { RefreshWhenBack } from "@/components/phone/RefreshWhenBack";
import { narrow, primaryButton } from "@/components/app/styles";
import { indiaToday } from "@/lib/dates";
import { sortSessions } from "@/lib/sessions";
import { getMyBookings, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "My profile — The Pause" };

export default async function AccountPage() {
  const [me, bookings] = await Promise.all([requireRole("patient"), getMyBookings()]);
  const time = new Date().getTime();
  const today = indiaToday();
  const { now, upcoming, past, changesAt } = sortSessions(bookings, time);
  return (
    <>
      <PageHeading title="My profile" sketch={upcoming.length > 0 ? "window" : undefined} />
      <div className={`${narrow} space-y-9 sm:pt-4 pb-14`}>
        <RefreshWhenBack />
        <RefreshAt time={changesAt} now={time} />
        {now.map((b) => <SessionNow key={b.id} booking={b} started={Date.parse(b.startsAt) <= time} />)}
        <ProfileCard fullName={me.fullName} phone={me.phone} email={me.email} />
        <section aria-labelledby="upcoming">
          <h2 id="upcoming" className="mb-3 text-2xl">Coming up</h2>
          {upcoming.length > 0 ? <ComingSessions bookings={upcoming} today={today} /> : (
            <>
              <p className="text-muted-foreground">Nothing booked yet.</p>
              <Ink name="two-chairs" className="mx-auto mt-6 mb-7 h-auto w-72" />
            </>
          )}
          <Link href="/book" prefetch={false} className={`${primaryButton} mt-4`}>Book a session</Link>
        </section>
        <InstallRow />
        {past.length > 0 && (
          <section aria-labelledby="past">
            <h2 id="past" className="mb-3 text-2xl">Past and cancelled</h2>
            <PastSessions bookings={past} today={today} />
          </section>
        )}
      </div>
    </>
  );
}
