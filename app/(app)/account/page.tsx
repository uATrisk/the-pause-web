import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { DayRow, RowArrow } from "@/components/app/account/DayRow";
import { GetInTouch } from "@/components/app/account/GetInTouch";
import { EmptyNote, NextNote, NowNote } from "@/components/app/account/Note";
import { Ink } from "@/components/app/Ink";
import { LineIcon, type LineIconName } from "@/components/app/LineIcon";
import { PendingLink } from "@/components/app/PendingLink";
import { RefreshAt } from "@/components/app/RefreshAt";
import { InstallRow } from "@/components/phone/InstallRow";
import { RefreshWhenBack } from "@/components/phone/RefreshWhenBack";
import { primaryButton } from "@/components/app/styles";
import { PAPER, WALL } from "@/lib/app-name";
import { indiaToday } from "@/lib/dates";
import { sortSessions } from "@/lib/sessions";
import { getMyBookings, requireRole } from "@/server/queries";
import "@/components/app/account/corner.css";

export const metadata: Metadata = { title: "Your corner · My profile at The Pause" };
export const viewport: Viewport = { themeColor: [{ media: "(max-width: 760px)", color: WALL }, { color: PAPER }] };

function Row({ href, icon, more, children }: { href: string; icon: LineIconName; more?: string | number; children: string }) {
  return (
    <li>
      <PendingLink href={href}>
        <LineIcon name={icon} />{children}
        {more !== undefined && <span className="row-more">{more}</span>}
        <RowArrow />
      </PendingLink>
    </li>
  );
}

/** The blue wall with a note for the next session, and everything else in a short list below it. */
export default async function AccountPage() {
  const [me, bookings] = await Promise.all([requireRole("patient"), getMyBookings()]);
  const time = new Date().getTime();
  const today = indiaToday();
  const { now, upcoming, past, changesAt } = sortSessions(bookings, time);
  const name = me.fullName?.trim().split(/\s+/)[0];
  const [next, later] = now.length > 0 ? [undefined, upcoming] : [upcoming[0], upcoming.slice(1)];
  const asked = [...now, ...upcoming].find((b) => b.status === "confirmed");
  return (
    <>
      <RefreshWhenBack />
      <RefreshAt time={changesAt} now={time} />
      <div className="corner">
        <div className="corner-in">
          <div>
            <h1 tabIndex={-1}>{name ? `Hello, ${name}` : "My profile"}</h1>
            <Ink name="two-chairs" className="corner-drawing" />
          </div>
          <div className="corner-notes">
            {now.map((b) => <NowNote key={b.id} booking={b} started={Date.parse(b.startsAt) <= time} />)}
            {upcoming.length > 0 ? (
              <section aria-label="Coming up">
                <ul className="note-rows">
                  {next && <li className="note-first"><NextNote booking={next} email={me.email} today={today} /></li>}
                  {later.map((b) => <DayRow key={b.id} booking={b} today={today} near tag={b.status === "held"} />)}
                </ul>
              </section>
            ) : now.length === 0 && (
              <EmptyNote>
                <Ink name="notebook" className="mx-auto h-28 w-auto" />
                <h2 className="mt-3">Nothing booked yet</h2>
                <Link href="/book" prefetch={false} className={`${primaryButton} mt-5`}>Book a session</Link>
              </EmptyNote>
            )}
          </div>
        </div>
      </div>
      <div className="px-5 pt-6 pb-10 min-[761px]:px-[5.25vw] min-[761px]:pt-12 min-[761px]:pb-20">
        <div className="corner-rest">
          {now.length + upcoming.length > 0 && <Link href="/book" prefetch={false} className={`${primaryButton} mb-2 min-[761px]:mb-5`}>Book another session</Link>}
          <ul className="corner-list">
            {asked && !asked.intakeSubmitted && <Row href={`/account/bookings/${asked.id}/intake`} icon="pencil" more="Optional">Session questions</Row>}
            {past.length > 0 && <Row href="/account/past" icon="past" more={past.length}>Past sessions</Row>}
            <Row href="/account/details" icon="person">My details</Row>
            <li><GetInTouch /></li>
            <InstallRow />
          </ul>
        </div>
      </div>
    </>
  );
}
