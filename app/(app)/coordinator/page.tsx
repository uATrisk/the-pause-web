import type { Metadata } from "next";
import { Figures, Panel } from "@/components/app/desk/Panel";
import { PageHeading } from "@/components/app/PageHeading";
import { BookingList } from "@/components/app/staff/BookingList";
import { DayPicker } from "@/components/app/staff/DayPicker";
import { NewBooking } from "@/components/app/staff/NewBooking";
import { TherapistsNow, WeekAhead } from "@/components/app/staff/Overview";
import { MAX_DAYS, nearbyDays, onDay, toDos } from "@/components/app/staff/range";
import { ToDoList } from "@/components/app/staff/ToDoList";
import { RefreshWhenBack } from "@/components/phone/RefreshWhenBack";
import { wide } from "@/components/app/styles";
import { addDays, isDate, longDay } from "@/lib/dates";
import { formatFee } from "@/lib/format";
import { getApplications, getCoordinatorBookings, getCoordinatorSlots, getOverview, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "Today · Admin · The Pause" };

export default async function TodayPage({ searchParams }: PageProps<"/coordinator">) {
  await requireRole("coordinator");
  const { day: asked } = await searchParams;
  const { today, from, to } = nearbyDays();
  const day = isDate(asked) ? asked : today;
  const now = new Date().toISOString();

  const [nearby, applications, numbers, slots] = await Promise.all([
    getCoordinatorBookings({ from, to }), getApplications(), getOverview(), getCoordinatorSlots({ from: today, to: addDays(today, MAX_DAYS - 1) }),
  ]);
  const all = day >= from && day <= to ? nearby.filter(onDay(day)) : await getCoordinatorBookings({ from: day, to: day });
  const active = all.filter((b) => b.status !== "cancelled" && b.status !== "expired");
  const dropped = all.filter((b) => b.status === "cancelled" || b.status === "expired");

  const { week, month, lastMonth, therapists } = numbers;
  const todays = nearby.filter(onDay(today)).filter((b) => ["confirmed", "completed", "no_show"].includes(b.status));
  const left = todays.filter((b) => b.endsAt > now).length;
  const ahead = week.reduce((sum, d) => sum + d.sessions, 0);
  const free = week.reduce((sum, d) => sum + d.free, 0);

  return (
    <>
      <PageHeading wide title={day === today ? "Today" : longDay(day)} actions={<NewBooking slots={slots.filter((s) => !s.booked && s.startsAt > now)} />}>
        {day === today && longDay(day)}
      </PageHeading>
      <div className={`${wide} pb-10 sm:pt-3`}>
        <RefreshWhenBack />
        <div className="grid gap-5 min-[1100px]:grid-cols-[minmax(0,1.9fr)_minmax(19rem,1fr)] min-[1100px]:items-start">
          <div className="min-[1100px]:col-span-2 empty:hidden">
            <ToDoList items={toDos(nearby)} forms={applications.filter((a) => a.state === "sent")} edits={numbers.editsWaiting} emails={numbers.emailsFailed} />
          </div>
          <div className="min-[1100px]:col-span-2">
            <Figures
              items={[
                { name: "Sessions today", value: todays.length, more: todays.length === 0 ? "None booked" : left === 0 ? "All over" : `${left} still to come` },
                { name: "Next 7 days", value: ahead, more: `${free} free ${free === 1 ? "time" : "times"} left` },
                { name: "Money this month", value: formatFee(month.netPaise), more: `${formatFee(lastMonth.netPaise)} by this day last month${numbers.testMoney ? ", with test payments" : ""}` },
                { name: "New patients this month", value: month.newPatients, more: `${lastMonth.newPatients} by this day last month` },
              ]}
            />
          </div>
          <Panel
            id="day" flush name={`Bookings on ${longDay(day)}`} title={day === today ? "Sessions today" : "Sessions on this day"}
            aside={<DayPicker path="/coordinator" by="day" value={day} today={today} />}
          >
            <div className="pt-2">
              {active.length > 0 ? <BookingList box={false} bookings={active} /> : (
                <p className="border-t px-5 py-8 text-center text-muted-foreground">No sessions on this day</p>
              )}
              {dropped.length > 0 && (
                <details className="border-t">
                  <summary className="flex min-h-12 cursor-pointer items-center px-5 font-bold text-accent">
                    Cancelled or not paid ({dropped.length})
                  </summary>
                  <BookingList box={false} bookings={dropped} />
                </details>
              )}
            </div>
          </Panel>
          <div className="grid min-w-0 gap-5">
            <WeekAhead week={week} />
            <TherapistsNow therapists={therapists} />
          </div>
        </div>
      </div>
    </>
  );
}
