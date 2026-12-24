import type { Metadata } from "next";
import { PageHeading } from "@/components/app/PageHeading";
import { Availability } from "@/components/app/staff/Availability";
import { DayPicker } from "@/components/app/staff/DayPicker";
import { wide } from "@/components/app/styles";
import { addDays, indiaToday, isDate, mondayOf } from "@/lib/dates";
import { getBookingOptions, getCoordinatorSlots, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "Availability — The Pause" };

export default async function AvailabilityPage({ searchParams }: PageProps<"/coordinator/availability">) {
  await requireRole("coordinator");
  const { week: asked } = await searchParams;
  const today = indiaToday();
  const week = mondayOf(isDate(asked) ? asked : today);
  const [{ therapists, onlineEnabled }, slots] = await Promise.all([
    getBookingOptions(),
    getCoordinatorSlots({ from: week, to: addDays(week, 6) }),
  ]);
  const people = therapists.map(({ id, name, sessionMinutes, feeClinicPaise, feeOnlinePaise }) => ({
    id, name, sessionMinutes, feeClinicPaise, feeOnlinePaise,
  }));
  return (
    <>
      <PageHeading wide sketch="clock" title="Availability">Times are in India time</PageHeading>
      <div className={`${wide} pt-4 pb-12`}>
        <DayPicker
          path="/coordinator/availability" param="week" value={week} step={7} today={mondayOf(today)}
          names={{ previous: "Previous week", next: "Next week", now: "Back to this week", pick: "Choose a week" }}
        />
        <Availability week={week} today={today} now={new Date().toISOString()} therapists={people} onlineEnabled={onlineEnabled} slots={slots} />
      </div>
    </>
  );
}
