import type { Metadata } from "next";
import { Empty } from "@/components/app/Empty";
import { PageHeading } from "@/components/app/PageHeading";
import { BookingList } from "@/components/app/staff/BookingList";
import { DayPicker } from "@/components/app/staff/DayPicker";
import { onDay, openableDays, toDos } from "@/components/app/staff/range";
import { ToDoList } from "@/components/app/staff/ToDoList";
import { isDate, longDay } from "@/lib/dates";
import { getCoordinatorBookings, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "Today — The Pause" };

export default async function TodayPage({ searchParams }: PageProps<"/coordinator">) {
  await requireRole("coordinator");
  const { day: asked } = await searchParams;
  const { today, from, to } = openableDays();
  const day = isDate(asked) ? asked : today;

  const nearby = await getCoordinatorBookings({ from, to });
  const all = day >= from && day <= to ? nearby.filter(onDay(day)) : await getCoordinatorBookings({ from: day, to: day });
  const active = all.filter((b) => b.status !== "cancelled" && b.status !== "expired");
  const dropped = all.filter((b) => b.status === "cancelled" || b.status === "expired");

  return (
    <>
      <PageHeading wide sketch="calendar" title={day === today ? "Today" : longDay(day)}>
        {day === today ? longDay(day) : "India time"}
      </PageHeading>
      <div className="mx-auto max-w-6xl px-5 py-6">
        <ToDoList items={toDos(nearby)} />
        <DayPicker
          path="/coordinator" param="day" value={day} step={1} today={today}
          names={{ previous: "Previous day", next: "Next day", now: "Back to today", pick: "Choose a day" }}
        />
        <section className="mt-6" aria-label={`Bookings on ${longDay(day)}`}>
          {active.length > 0 ? (
            <BookingList bookings={active} />
          ) : (
            <Empty sketch="cup" title="No sessions on this day" />
          )}
        </section>
        {dropped.length > 0 && (
          <details className="mt-6">
            <summary className="flex min-h-11 w-fit cursor-pointer items-center font-bold text-accent">
              Cancelled or not paid ({dropped.length})
            </summary>
            <BookingList bookings={dropped} />
          </details>
        )}
      </div>
    </>
  );
}
