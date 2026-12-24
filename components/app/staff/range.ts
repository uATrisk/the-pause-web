import { addDays, indiaDate, indiaToday } from "@/lib/dates";
import type { CoordinatorBookingDto } from "@/lib/contracts";

/** The backend reads at most this many days at once. */
export const MAX_DAYS = 62;

/** The days checked for things that still need action: 20 days back, the rest ahead. */
export function nearbyDays() {
  const today = indiaToday();
  return { today, from: addDays(today, -20), to: addDays(today, MAX_DAYS - 21) };
}

export interface ToDo {
  booking: CoordinatorBookingDto;
  what: string;
}

/** What the coordinator still has to deal with, oldest first. */
export function toDos(bookings: CoordinatorBookingDto[], now = Date.now()): ToDo[] {
  return bookings.flatMap((booking) => {
    const over = Date.parse(booking.endsAt) <= now;
    const what: string[] = [];
    if (booking.status === "confirmed" && over) what.push("Record what happened");
    if (booking.status === "confirmed" && !over && booking.format === "online" && !booking.meetingUrl) {
      what.push("Add the session link");
    }
    if (booking.payment?.status === "refund_pending") what.push("Refund in progress");
    return what.map((text) => ({ booking, what: text }));
  });
}

export const onDay = (day: string) => (item: { startsAt: string }) => indiaDate(item.startsAt) === day;
