import type { Metadata } from "next";
import { PageHeading } from "@/components/app/PageHeading";
import { Availability } from "@/components/app/staff/Availability";
import { wide } from "@/components/app/styles";
import { addDays, indiaToday, isDate } from "@/lib/dates";
import { getSchedule, getStaffTherapists, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "Times · Admin · The Pause" };

export default async function AvailabilityPage({ searchParams }: PageProps<"/coordinator/availability">) {
  await requireRole("coordinator");
  const { week: asked, who } = await searchParams;
  const today = indiaToday();
  const week = isDate(asked) ? asked : today;
  const [{ therapists, onlineEnabled }, slots] = await Promise.all([
    getStaffTherapists(),
    getSchedule({ from: week, to: addDays(week, 6) }),
  ]);
  const people = therapists.map(({ id, name, sessionMinutes, feeClinicPaise, feeOnlinePaise, bookable }) => ({
    id, name, sessionMinutes, feeClinicPaise, feeOnlinePaise, bookable,
  }));
  return (
    <>
      <PageHeading wide title="Times" />
      <div className={`${wide} pb-10 sm:pt-3`}>
        <Availability path="/coordinator/availability" first={people.some((t) => t.id === who) ? String(who) : ""} week={week} today={today} now={new Date().toISOString()} therapists={people} onlineEnabled={onlineEnabled} slots={slots} />
      </div>
    </>
  );
}
