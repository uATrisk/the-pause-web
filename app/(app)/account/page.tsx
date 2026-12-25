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

export const metadata: Metadata = { title: "Your corner · My profile at The Pause" };

export default async function AccountPage() {
  const [me, bookings] = await Promise.all([requireRole("patient"), getMyBookings()]);
  const time = new Date().getTime();
  const today = indiaToday();
  const { now, upcoming, past, changesAt } = sortSessions(bookings, time);
  const name = me.fullName?.trim().split(/\s+/)[0];
  return (
    <>
      <PageHeading title={name ? `Hello, ${name}` : "My profile"} />
      <div className={`${narrow} space-y-10 pt-2 sm:pt-5 pb-14`}>
        <RefreshWhenBack />
        <RefreshAt time={changesAt} now={time} />
        {now.map((b) => <SessionNow key={b.id} booking={b} started={Date.parse(b.startsAt) <= time} />)}
        {(upcoming.length > 0 || now.length === 0) && (
          <section aria-labelledby="upcoming">
            <h2 id="upcoming" className="mb-3 text-2xl">{upcoming.length > 0 ? "Coming up" : "Your next session"}</h2>
            {upcoming.length > 0 ? <ComingSessions bookings={upcoming} today={today} /> : (
              <div className="rounded-3xl border border-line bg-white px-5 pt-6 pb-5 text-center sm:p-8">
                <Ink name="two-chairs" className="mx-auto h-auto w-52" />
                <p className="mt-4 text-lg">Nothing booked yet.</p>
                <Link href="/book" prefetch={false} className={`${primaryButton} mt-4`}>Book a session</Link>
              </div>
            )}
          </section>
        )}
        {(upcoming.length > 0 || now.length > 0) && <Link href="/book" prefetch={false} className={`${primaryButton} max-sm:-mt-5 sm:-mt-4`}>Book another session</Link>}
        {past.length > 0 && (
          <section aria-labelledby="past">
            <h2 id="past" className="mb-3 text-2xl">Past and cancelled</h2>
            <PastSessions bookings={past} today={today} />
          </section>
        )}
        <ProfileCard fullName={me.fullName} phone={me.phone} email={me.email} />
        <InstallRow />
      </div>
    </>
  );
}
