import type { Metadata } from "next";
import { DeskDate } from "@/components/app/desk/DeskDate";
import { Ink } from "@/components/app/Ink";
import { PendingLink } from "@/components/app/PendingLink";
import { BookingList } from "@/components/app/staff/BookingList";
import { DayBook } from "@/components/app/staff/DayBook";
import { DayPicker } from "@/components/app/staff/DayPicker";
import { NewBooking } from "@/components/app/staff/NewBooking";
import { MAX_DAYS, nearbyDays, onDay, toDos } from "@/components/app/staff/range";
import { ToDoList } from "@/components/app/staff/ToDoList";
import { WeekStrip } from "@/components/app/staff/WeekStrip";
import { RefreshWhenBack } from "@/components/phone/RefreshWhenBack";
import { tapLink } from "@/components/app/styles";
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
  // Seven days from today, or from the day that was picked when it is further away.
  const first = day >= today && day < addDays(today, 7) ? today : day;
  const last = addDays(first, 6);

  const [nearby, applications, numbers, slots, further] = await Promise.all([
    getCoordinatorBookings({ from, to }), getApplications(), getOverview(), getCoordinatorSlots({ from: today, to: addDays(today, MAX_DAYS - 1) }),
    first >= from && last <= to ? null : getCoordinatorBookings({ from: first, to: last }),
  ]);
  const bookings = further ?? nearby;
  const open = slots.filter((s) => !s.booked && s.startsAt > now);
  const took = bookings.filter((b) => ["confirmed", "completed", "no_show"].includes(b.status));
  const all = bookings.filter(onDay(day));
  const active = all.filter((b) => b.status !== "cancelled" && b.status !== "expired");
  const dropped = all.filter((b) => b.status === "cancelled" || b.status === "expired");
  const free = open.filter(onDay(day));
  const { month, lastMonth } = numbers;
  const [thisName, lastName] = [today, addDays(`${today.slice(0, 7)}-01`, -1)].map((date) => longDay(date).split(" ").pop());

  return (
    <div className="desk-today">
      <RefreshWhenBack />
      <div className="desk-days px-(--edge) pt-3 min-[761px]:pt-10 min-[761px]:pr-6 min-[761px]:pb-10">
        <div className="flex items-end justify-between gap-3 min-[761px]:block">
          <DeskDate day={day} today={today} />
          <div className="shrink-0 min-[761px]:mt-6"><NewBooking slots={open} round /></div>
        </div>
        <div className="mt-4 max-[760px]:-mx-3 min-[761px]:mt-7">
          <WeekStrip day={day} today={today} days={Array.from({ length: 7 }, (_, i) => addDays(first, i)).map((date) => ({ date, sessions: took.filter(onDay(date)).length, free: open.filter(onDay(date)).length }))} />
        </div>
        <div className="min-[761px]:mt-4 max-[760px]:pb-1"><DayPicker slim path="/coordinator" by="day" value={day} today={today} /></div>
      </div>

      <div className="todo app-yellow px-(--edge) min-[1100px]:px-7 min-[1100px]:pt-10 min-[1100px]:pb-4">
        <ToDoList items={toDos(nearby)} forms={applications.filter((a) => a.state === "sent")} edits={numbers.editsWaiting} emails={numbers.emailsFailed} />
      </div>

      <section aria-label={`Bookings on ${longDay(day)}`} className="day-page min-w-0 pb-6">
        {active.length + free.length > 0 ? <DayBook bookings={active} slots={free} now={now} isToday={day === today} order={numbers.therapists.map((t) => t.id)} /> : (
          <div className="px-(--edge) py-12 text-center min-[761px]:py-24">
            <Ink name="chair" className="mx-auto h-28 w-auto" />
            <p className="mt-4 font-heading text-2xl tracking-[-0.04em]">{day < today ? "No sessions on this day" : "Nothing booked, and no free times"}</p>
            {day >= today && <PendingLink href={`/coordinator/availability?week=${day}`} className={tapLink}>Add times</PendingLink>}
          </div>
        )}
        {free.length > 0 && (
          <PendingLink href={`/coordinator/availability?week=${day}`} className="app-tap relative flex min-h-14 items-center border-b px-(--edge) font-bold min-[761px]:hidden">
            {free.length === 1 ? "1 free time on this day" : `${free.length} free times on this day`}
          </PendingLink>
        )}
        {dropped.length > 0 && (
          <details className="px-(--edge) min-[761px]:px-6">
            <summary className="flex min-h-14 cursor-pointer items-center font-bold text-accent">Cancelled or not paid ({dropped.length})</summary>
            <BookingList bookings={dropped} />
          </details>
        )}
      </section>

      <section aria-labelledby="month" className="month px-(--edge) pt-6 pb-8 min-[1100px]:px-7">
        <h2 id="month" className="text-2xl">{thisName} so far</h2>
        <ul className="mt-2 grid gap-1.5 leading-snug">
          <li><strong>{formatFee(month.netPaise)}</strong> came in{numbers.testMoney && ", with test payments"}</li>
          <li><strong>{month.sessions}</strong> {month.sessions === 1 ? "session" : "sessions"}</li>
          <li>{month.newPatients === 0 ? "No new patients" : <><strong>{month.newPatients}</strong> new {month.newPatients === 1 ? "patient" : "patients"}</>}</li>
        </ul>
        <p className="mt-3 text-[0.92rem] text-[#3f4a45]">
          By this day in {lastName}: {formatFee(lastMonth.netPaise)}, {lastMonth.sessions} {lastMonth.sessions === 1 ? "session" : "sessions"}, {lastMonth.newPatients} new
        </p>
        <PendingLink href="/coordinator/money" className="relative inline-flex min-h-11 items-center font-bold underline decoration-1 underline-offset-4">See the money</PendingLink>
      </section>
    </div>
  );
}
