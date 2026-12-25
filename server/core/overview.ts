import "server-only";
import { and, asc, eq, gt, gte, inArray, isNull, lt, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { booking, payment, slot, therapist, therapistApplication } from "@/db/schema";
import type { OverviewDto } from "@/lib/contracts";
import { addDays, indiaDate, indiaToday } from "@/lib/dates";
import { tidyName } from "@/lib/tidy";
import { failedEmails } from "./email";
import { netBetween } from "./money";
import { editsWaiting } from "./profile-edits";
import { isBookable } from "./therapists";

const at = (date: string) => new Date(`${date}T00:00:00+05:30`);
/** Written out, because Drizzle leaves the table away in a query on one table, and the bookings inside have an id too. */
const slotId = sql.raw('"slot"."id"');
const real = inArray(booking.status, ["confirmed", "completed", "no_show"]);

/** The same days of the month before, so a month that has just begun is compared fairly. */
function months(today: string) {
  const first = `${today.slice(0, 7)}-01`;
  const lastEnd = addDays(first, -1);
  const lastFirst = `${lastEnd.slice(0, 7)}-01`;
  const same = `${lastEnd.slice(0, 7)}-${today.slice(8)}`;
  return { first, lastFirst, lastSame: same > lastEnd ? lastEnd : same };
}

async function monthOf(from: string, to: string) {
  const db = getDb();
  const [start, end] = [at(from), at(addDays(to, 1))];
  const [[{ sessions }], [{ newPatients }], net] = await Promise.all([
    db.select({ sessions: sql<number>`count(*)::int` }).from(booking).innerJoin(slot, eq(slot.id, booking.slotId))
      .where(and(inArray(booking.status, ["confirmed", "completed"]), gte(slot.startsAt, start), lt(slot.startsAt, end))),
    // Someone is new in the month of their first real booking.
    db.select({ newPatients: sql<number>`count(*)::int` }).from(
      db.select({ first: sql<Date>`min(${booking.createdAt})`.as("first") }).from(booking).where(real).groupBy(booking.patientId).as("firsts"),
    ).where(sql`first >= ${start.toISOString()}::timestamptz and first < ${end.toISOString()}::timestamptz`),
    netBetween(from, to),
  ]);
  return { sessions, newPatients, ...net };
}

/** The numbers and open tasks on the admin's first page. No names of patients. */
export async function overview(): Promise<OverviewDto> {
  const db = getDb();
  const today = indiaToday();
  const { first, lastFirst, lastSame } = months(today);
  const [start, end] = [at(today), at(addDays(today, 7))];
  const taken = sql`exists (select 1 from ${booking} b where b.slot_id = ${slotId} and (b.status in ('confirmed', 'completed', 'no_show') or (b.status = 'held' and b.hold_expires_at > now())))`;
  const [month, last, slots, people, edits, [{ forms }], [{ refunds }], emails, nextFree] = await Promise.all([
    monthOf(first, today), monthOf(lastFirst, lastSame),
    db.select({ startsAt: slot.startsAt, therapistId: slot.therapistId, booked: sql<boolean>`exists (select 1 from ${booking} b where b.slot_id = ${slotId} and b.status in ('confirmed', 'completed', 'no_show'))`, taken: sql<boolean>`${taken}` })
      .from(slot).where(and(isNull(slot.removedAt), gte(slot.startsAt, start), lt(slot.startsAt, end))),
    db.select({ id: therapist.id, name: therapist.name, photoUrl: therapist.photoUrl }).from(therapist).where(isBookable(db))
      .orderBy(asc(therapist.displayOrder), asc(therapist.name)),
    editsWaiting(),
    db.select({ forms: sql<number>`count(*)::int` }).from(therapistApplication).where(eq(therapistApplication.status, "sent")),
    db.select({ refunds: sql<number>`count(*)::int` }).from(payment).where(eq(payment.status, "refund_pending")),
    failedEmails(),
    db.select({ therapistId: slot.therapistId, first: sql<string>`min(${slot.startsAt})` }).from(slot)
      .where(and(isNull(slot.removedAt), gt(slot.startsAt, sql`now()`), sql`not ${taken}`)).groupBy(slot.therapistId),
  ]);
  const now = new Date();
  const free = (s: (typeof slots)[number]) => !s.taken && s.startsAt > now;
  return {
    week: Array.from({ length: 7 }, (_, i) => {
      const date = addDays(today, i);
      const those = slots.filter((s) => indiaDate(s.startsAt) === date);
      return { date, sessions: those.filter((s) => s.booked).length, free: those.filter(free).length };
    }),
    month: { sessions: month.sessions, netPaise: month.netPaise, newPatients: month.newPatients },
    lastMonth: { sessions: last.sessions, netPaise: last.netPaise, newPatients: last.newPatients },
    editsWaiting: edits.map((e) => ({ ...e, name: tidyName(e.name) })), formsWaiting: forms, refundsWaiting: refunds, emailsFailed: emails,
    therapists: people.map((t) => {
      const own = slots.filter((s) => s.therapistId === t.id);
      const next = nextFree.find((n) => n.therapistId === t.id);
      return { ...t, name: tidyName(t.name), sessions: own.filter((s) => s.booked).length, free: own.filter(free).length, nextFree: next ? new Date(next.first).toISOString() : null };
    }),
    testMoney: month.testMoney || last.testMoney,
  };
}
