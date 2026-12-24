import type { PatientBookingDto } from "./contracts";
import { JOIN_EARLY_MINUTES } from "./policy";

export interface SortedSessions {
  now: PatientBookingDto[];
  upcoming: PatientBookingDto[];
  past: PatientBookingDto[];
  /** When a session next moves from one group to another. */
  changesAt: number | null;
}

const EARLY = JOIN_EARLY_MINUTES * 60_000;

/** A patient's sessions as they stand at one moment. They arrive newest first. */
export function sortSessions(bookings: PatientBookingDto[], at: number): SortedSessions {
  const now: PatientBookingDto[] = [];
  const upcoming: PatientBookingDto[] = [];
  const past: PatientBookingDto[] = [];
  const moments: number[] = [];
  for (const b of bookings) {
    const opens = Date.parse(b.startsAt) - EARLY;
    const ends = Date.parse(b.endsAt);
    if ((b.status === "confirmed" || b.status === "held") && ends > at) {
      moments.push(ends, opens);
      if (b.status === "held" && b.holdExpiresAt) moments.push(Date.parse(b.holdExpiresAt));
      (b.status === "confirmed" && opens <= at ? now : upcoming).unshift(b);
    } else if (b.status !== "expired" || (b.payment && b.payment.status !== "created" && b.payment.status !== "failed")) {
      // A booking that was never paid for was never a session.
      past.push(b);
    }
  }
  const later = moments.filter((moment) => moment > at);
  return { now, upcoming, past, changesAt: later.length > 0 ? Math.min(...later) : null };
}
