import type { Metadata } from "next";
import { Empty } from "@/components/app/Empty";
import { PageHeading } from "@/components/app/PageHeading";
import { BookingList } from "@/components/app/staff/BookingList";
import { DayPicker } from "@/components/app/staff/DayPicker";
import { nearbyDays, onDay, toDos } from "@/components/app/staff/range";
import { ToDoList } from "@/components/app/staff/ToDoList";
import { RefreshWhenBack } from "@/components/phone/RefreshWhenBack";
import { wide } from "@/components/app/styles";
import { isDate, longDay } from "@/lib/dates";
import { getApplications, getCoordinatorBookings, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "Today — The Pause" };

export default async function TodayPage({ searchParams }: PageProps<"/coordinator">) {
  await requireRole("coordinator");
  const { day: asked } = await searchParams;
  const { today, from, to } = nearbyDays();
  const day = isDate(asked) ? asked : today;

  const [nearby, applications] = await Promise.all([getCoordinatorBookings({ from, to }), getApplications()]);
  const all = day >= from && day <= to ? nearby.filter(onDay(day)) : await getCoordinatorBookings({ from: day, to: day });
  const active = all.filter((b) => b.status !== "cancelled" && b.status !== "expired");
  const dropped = all.filter((b) => b.status === "cancelled" || b.status === "expired");

  return (
    <>
      <PageHeading wide title={day === today ? "Today" : longDay(day)}>
        {day === today && longDay(day)}
      </PageHeading>
      <div className={`${wide} sm:pt-4 pb-12`}>
        <RefreshWhenBack />
        <ToDoList items={toDos(nearby)} forms={applications.filter((a) => a.state === "sent")} />
        <DayPicker path="/coordinator" by="day" value={day} today={today} />
        <section className="mt-6" aria-label={`Bookings on ${longDay(day)}`}>
          {active.length > 0 ? (
            <BookingList bookings={active} />
          ) : (
            <Empty sketch="chair" title="No sessions on this day" />
          )}
        </section>
        {dropped.length > 0 && (
          <details className="mt-6">
            <summary className="flex min-h-11 w-fit cursor-pointer items-center font-bold underline decoration-1 underline-offset-4 hover:text-accent">
              Cancelled or not paid ({dropped.length})
            </summary>
            <BookingList bookings={dropped} />
          </details>
        )}
      </div>
    </>
  );
}
