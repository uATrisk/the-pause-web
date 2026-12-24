import type { Metadata } from "next";
import { PageHeading } from "@/components/app/PageHeading";
import { Availability } from "@/components/app/staff/Availability";
import { DayPicker } from "@/components/app/staff/DayPicker";
import { RefreshOnReturn } from "@/components/app/staff/RefreshOnReturn";
import { wide } from "@/components/app/styles";
import { addDays, indiaToday, isDate, mondayOf } from "@/lib/dates";
import { getMyTimes, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "My times — The Pause" };

export default async function MyTimesPage({ searchParams }: PageProps<"/clinician/times">) {
  await requireRole("clinician");
  const { week: asked } = await searchParams;
  const today = indiaToday();
  const week = mondayOf(isDate(asked) ? asked : today);
  const { therapist: { id, name, sessionMinutes, feeClinicPaise, feeOnlinePaise }, onlineEnabled, slots } =
    await getMyTimes({ from: week, to: addDays(week, 6) });
  return (
    <>
      <PageHeading wide title="My times" />
      <div className={`${wide} pt-4 pb-12`}>
        <RefreshOnReturn />
        <DayPicker
          path="/clinician/times" param="week" value={week} step={7} today={mondayOf(today)}
          names={{ previous: "Previous week", next: "Next week", now: "Back to this week", pick: "Choose a week" }}
        />
        <Availability
          one own path="/clinician/times" week={week} today={today} now={new Date().toISOString()} onlineEnabled={onlineEnabled} slots={slots}
          therapists={[{ id, name, sessionMinutes, feeClinicPaise, feeOnlinePaise, bookable: true }]}
        />
      </div>
    </>
  );
}
