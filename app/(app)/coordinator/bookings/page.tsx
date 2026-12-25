import type { Metadata } from "next";
import { PageHeading } from "@/components/app/PageHeading";
import { BookingSearch } from "@/components/app/staff/BookingSearch";
import { NewBooking } from "@/components/app/staff/NewBooking";
import { MAX_DAYS } from "@/components/app/staff/range";
import { addDays, daysBetween, indiaToday, isDate } from "@/lib/dates";
import { getCoordinatorBookings, getCoordinatorSlots, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "Bookings · Admin · The Pause" };

export default async function BookingsPage({ searchParams }: PageProps<"/coordinator/bookings">) {
  await requireRole("coordinator");
  const asked = await searchParams;
  const today = indiaToday();
  let from = addDays(today, -7);
  let to = addDays(today, 30);
  if (isDate(asked.from) && isDate(asked.to)) {
    const days = daysBetween(asked.from, asked.to) + 1;
    if (days >= 1 && days <= MAX_DAYS) ({ from, to } = { from: asked.from, to: asked.to });
  }
  const now = new Date().toISOString();
  const [bookings, slots] = await Promise.all([
    getCoordinatorBookings({ from, to }), getCoordinatorSlots({ from: today, to: addDays(today, MAX_DAYS - 1) }),
  ]);
  return (
    <>
      <PageHeading wide title="Bookings" actions={<NewBooking slots={slots.filter((s) => !s.booked && s.startsAt > now)} />} />
      <BookingSearch bookings={bookings} from={from} to={to} today={today} />
    </>
  );
}
