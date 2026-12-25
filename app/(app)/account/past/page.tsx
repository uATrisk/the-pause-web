import type { Metadata } from "next";
import { DayRow } from "@/components/app/account/DayRow";
import { BackLink } from "@/components/app/BackLink";
import { Empty } from "@/components/app/Empty";
import { PageHeading } from "@/components/app/PageHeading";
import { PendingLink } from "@/components/app/PendingLink";
import { narrow, tapLink } from "@/components/app/styles";
import { indiaToday } from "@/lib/dates";
import { sortSessions } from "@/lib/sessions";
import { getMyBookings, requireRole } from "@/server/queries";
import "@/components/app/account/corner.css";

export const metadata: Metadata = { title: "Behind you · Past sessions at The Pause" };

export default async function PastPage() {
  await requireRole("patient");
  const { past } = sortSessions(await getMyBookings(), new Date().getTime());
  const today = indiaToday();
  return (
    <>
      <PageHeading title="Past sessions" back={<BackLink href="/account" name="Back to my profile">My profile</BackLink>} />
      <div className={`${narrow} pb-14 sm:pt-1`}>
        <PendingLink href="/account" className={`${tapLink} mb-3 max-sm:hidden`}>Back to my profile</PendingLink>
        {past.length === 0 ? <Empty sketch="two-chairs" title="No past sessions yet" /> : (
          // A session that is over says so by standing here. Only the exceptions need a word.
          <ul className="past-rows border-t border-[#b9c7d3]">
            {past.map((b) => <DayRow key={b.id} booking={b} today={today} tag={b.status !== "confirmed" && b.status !== "completed"} />)}
          </ul>
        )}
      </div>
    </>
  );
}
