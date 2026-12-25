import "server-only";
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lt, lte, or, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { booking, clinicPayment, patientProfile, payment, slot, therapist } from "@/db/schema";
import type { ClinicMethod, MoneyDto, MoneyRowDto } from "@/lib/contracts";
import { addDays, daysBetween, indiaDate, indiaToday } from "@/lib/dates";
import { tidyName } from "@/lib/tidy";
import { note } from "./activity";
import { AppError, parse, pgCode } from "./errors";
import type { DateRange } from "./reads";

/** A year and a day, so a whole financial year always fits. */
export const MONEY_DAYS = 366;

const at = (date: string) => new Date(`${date}T00:00:00+05:30`);

export function moneyRange(input: DateRange) {
  const { from, to } = parse(z.object({ from: z.iso.date("Choose a date."), to: z.iso.date("Choose a date.") }), input);
  const days = daysBetween(from, to) + 1;
  if (days < 1) throw new AppError("INVALID_INPUT", { to: "The last day comes before the first day." });
  if (days > MONEY_DAYS) throw new AppError("INVALID_INPUT", { to: "Choose up to one year." });
  return { from, to, days, start: at(from), end: at(addDays(to, 1)) };
}

const about = {
  bookingId: booking.id, reference: booking.reference, patientName: patientProfile.fullName,
  therapistId: therapist.id, therapistName: therapist.name, sessionAt: slot.startsAt,
};

/** Everything that came in or went out in these days, newest first. A day is a day in India. */
async function moneyRows(from: string, to: string, start: Date, end: Date): Promise<MoneyRowDto[]> {
  const db = getDb();
  const [online, desk] = await Promise.all([
    db.select({ ...about, p: payment }).from(payment)
      .innerJoin(booking, eq(booking.id, payment.bookingId)).innerJoin(slot, eq(slot.id, booking.slotId))
      .innerJoin(therapist, eq(therapist.id, slot.therapistId)).innerJoin(patientProfile, eq(patientProfile.userId, booking.patientId))
      .where(and(isNotNull(payment.paidAt), or(
        and(gte(payment.paidAt, start), lt(payment.paidAt, end)),
        and(gte(payment.refundedAt, start), lt(payment.refundedAt, end)),
      ))),
    db.select({ ...about, c: clinicPayment }).from(clinicPayment)
      .innerJoin(booking, eq(booking.id, clinicPayment.bookingId)).innerJoin(slot, eq(slot.id, booking.slotId))
      .innerJoin(therapist, eq(therapist.id, slot.therapistId)).innerJoin(patientProfile, eq(patientProfile.userId, booking.patientId))
      .where(and(isNull(clinicPayment.removedAt), gte(clinicPayment.receivedOn, from), lte(clinicPayment.receivedOn, to))),
  ]);
  const inside = (moment: Date | null) => moment !== null && moment >= start && moment < end;
  const rows: (MoneyRowDto & { order: number })[] = [];
  for (const { p, ...b } of online) {
    const row = {
      way: "online" as const, amountPaise: p.amountPaise, isTest: p.provider === "mock", bookingId: b.bookingId, reference: b.reference,
      patientName: tidyName(b.patientName), therapistId: b.therapistId, therapistName: tidyName(b.therapistName), sessionAt: b.sessionAt.toISOString(),
    };
    if (inside(p.paidAt)) {
      rows.push({ ...row, id: `${p.id}-in`, kind: "received", date: indiaDate(p.paidAt!), order: p.paidAt!.getTime() });
      // Decided, but not back with the patient yet. It has no day of its own.
      if (p.status === "refund_pending") rows.push({ ...row, id: `${p.id}-wait`, kind: "refund_waiting", date: indiaDate(p.paidAt!), order: p.paidAt!.getTime() + 1 });
    }
    if (inside(p.refundedAt)) rows.push({ ...row, id: `${p.id}-out`, kind: "refunded", date: indiaDate(p.refundedAt!), order: p.refundedAt!.getTime() });
  }
  for (const { c, ...b } of desk) {
    rows.push({
      id: c.id, kind: "received", way: c.method, amountPaise: c.amountPaise, isTest: false, date: c.receivedOn, bookingId: b.bookingId, reference: b.reference,
      patientName: tidyName(b.patientName), therapistId: b.therapistId, therapistName: tidyName(b.therapistName), sessionAt: b.sessionAt.toISOString(),
      order: at(c.receivedOn).getTime() + 12 * 3_600_000,
    });
  }
  return rows.sort((a, b) => b.order - a.order).map(({ id, date, kind, way, amountPaise, bookingId, reference, patientName, therapistId, therapistName, sessionAt, isTest }) =>
    ({ id, date, kind, way, amountPaise, bookingId, reference, patientName, therapistId, therapistName, sessionAt, isTest }));
}

const total = (rows: MoneyRowDto[], which: (row: MoneyRowDto) => boolean) =>
  rows.reduce((sum, row) => (which(row) ? sum + row.amountPaise : sum), 0);
export const netOf = (rows: MoneyRowDto[]) => total(rows, (r) => r.kind === "received") - total(rows, (r) => r.kind === "refunded");

/** One bar for each day of a month or less, and for each month of anything longer. */
function pointsOf(rows: MoneyRowDto[], from: string, to: string, days: number) {
  const monthly = days > 45;
  const keys: string[] = [];
  if (monthly) {
    for (let month = from.slice(0, 7); month <= to.slice(0, 7);) {
      keys.push(month);
      const [y, m] = month.split("-").map(Number);
      month = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
    }
  } else {
    for (let i = 0; i < days; i++) keys.push(addDays(from, i));
  }
  const sums = new Map(keys.map((key) => [key, 0]));
  for (const row of rows) {
    if (row.kind === "refund_waiting") continue;
    const key = monthly ? row.date.slice(0, 7) : row.date;
    sums.set(key, (sums.get(key) ?? 0) + (row.kind === "received" ? row.amountPaise : -row.amountPaise));
  }
  return keys.map((key) => {
    const date = monthly ? `${key}-01` : key;
    const label = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", ...(monthly ? { month: "short", year: "2-digit" } : { day: "numeric", month: "short" }) })
      .format(new Date(`${date}T00:00:00Z`));
    return { label, date, amountPaise: sums.get(key)! };
  });
}

export async function money(input: DateRange): Promise<MoneyDto> {
  const { from, to, days, start, end } = moneyRange(input);
  const db = getDb();
  const during = and(gte(slot.startsAt, start), lt(slot.startsAt, end));
  const counted = (status: "completed" | "no_show" | "cancelled" | "confirmed") => sql<number>`count(*) filter (where ${booking.status} = ${status})::int`;
  const [rows, sessions, unpaid] = await Promise.all([
    moneyRows(from, to, start, end),
    db.select({
      id: therapist.id, name: therapist.name, completed: counted("completed"), missed: counted("no_show"),
      cancelled: counted("cancelled"), toCome: counted("confirmed"),
    }).from(therapist)
      .leftJoin(slot, and(eq(slot.therapistId, therapist.id), during)).leftJoin(booking, eq(booking.slotId, slot.id))
      .groupBy(therapist.id).orderBy(asc(therapist.displayOrder), asc(therapist.name)),
    db.select({ bookingId: booking.id, reference: booking.reference, patientName: patientProfile.fullName, startsAt: slot.startsAt }).from(booking)
      .innerJoin(slot, eq(slot.id, booking.slotId)).innerJoin(patientProfile, eq(patientProfile.userId, booking.patientId))
      .leftJoin(payment, eq(payment.bookingId, booking.id))
      .leftJoin(clinicPayment, and(eq(clinicPayment.bookingId, booking.id), isNull(clinicPayment.removedAt)))
      .where(and(during, lt(slot.endsAt, sql`now()`), inArray(booking.status, ["confirmed", "completed"]), isNull(payment.paidAt), isNull(clinicPayment.id)))
      .orderBy(desc(slot.startsAt)).limit(100),
  ]);
  const received = total(rows, (r) => r.kind === "received");
  const online = total(rows, (r) => r.kind === "received" && r.way === "online");
  const refunded = total(rows, (r) => r.kind === "refunded");
  return {
    from, to, receivedPaise: received, onlinePaise: online, clinicPaise: received - online, refundedPaise: refunded,
    waitingPaise: total(rows, (r) => r.kind === "refund_waiting"), netPaise: received - refunded,
    points: pointsOf(rows, from, to, days),
    therapists: sessions.map((t) => ({ ...t, name: tidyName(t.name), netPaise: netOf(rows.filter((r) => r.therapistId === t.id)) }))
      .filter((t) => t.netPaise !== 0 || t.completed + t.missed + t.cancelled + t.toCome > 0),
    unpaid: unpaid.map((u) => ({ ...u, patientName: tidyName(u.patientName), startsAt: u.startsAt.toISOString() })),
    rows, testMoney: rows.some((r) => r.isTest),
  };
}

/** Net money between two India dates. */
export async function netBetween(from: string, to: string) {
  const { start, end } = moneyRange({ from, to });
  const rows = await moneyRows(from, to, start, end);
  return { netPaise: netOf(rows), testMoney: rows.some((r) => r.isTest) };
}

// ---------- Money the clinic takes itself ----------

const METHODS = ["cash", "upi", "card", "bank"] as const satisfies readonly ClinicMethod[];
const recordSchema = z.object({
  bookingId: z.uuid(),
  amountPaise: z.number("Type the amount in rupees.").int("Type whole rupees.").min(100, "The amount must be at least ₹1.").max(10_000_000, "The amount can be up to ₹1,00,000."),
  method: z.enum(METHODS, { error: "Choose how it was paid." }),
  receivedOn: z.iso.date("Choose a date."),
});

/** Only for a session without an online payment, so nothing is ever counted twice. */
export async function recordClinicPayment(actorId: string, input: { bookingId: string; amountPaise: number; method: ClinicMethod; receivedOn: string }) {
  const data = parse(recordSchema, input);
  if (data.receivedOn > indiaToday()) throw new AppError("INVALID_INPUT", { receivedOn: "Choose today or an earlier day." });
  try {
    return await getDb().transaction(async (tx) => {
      const [b] = await tx.select().from(booking).where(eq(booking.id, data.bookingId)).for("update");
      if (!b) throw new AppError("NOT_FOUND");
      const [p] = await tx.select().from(payment).where(eq(payment.bookingId, b.id));
      if (p && p.paidAt) throw new AppError("WRONG_STATE", undefined, "This session was already paid online.");
      if (!["confirmed", "completed", "no_show"].includes(b.status)) throw new AppError("WRONG_STATE");
      const [row] = await tx.insert(clinicPayment).values({ ...data, recordedBy: actorId }).returning({ id: clinicPayment.id });
      await note(tx, actorId, "clinic_payment_added", { bookingId: b.id });
      return { id: row.id };
    });
  } catch (error) {
    if (pgCode(error) === "23505") throw new AppError("WRONG_STATE", undefined, "A payment is already written down for this session.");
    throw error;
  }
}

export async function removeClinicPayment(actorId: string, id: string) {
  return getDb().transaction(async (tx) => {
    const [row] = await tx.update(clinicPayment).set({ removedAt: sql`now()` })
      .where(and(eq(clinicPayment.id, id), isNull(clinicPayment.removedAt))).returning({ bookingId: clinicPayment.bookingId });
    if (!row) throw new AppError("NOT_FOUND");
    await note(tx, actorId, "clinic_payment_removed", { bookingId: row.bookingId });
    return { removed: true as const };
  });
}

// ---------- Downloads ----------

/** A cell that starts like a formula would run in Excel, so it gets a quote in front. */
const cell = (value: string | number) => {
  const text = typeof value === "number" ? String(value) : /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};
/** The mark at the start tells Excel to read ₹ and names in any script correctly. */
export const toCsv = (rows: (string | number)[][]) => `\uFEFF${rows.map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`;

const KIND = { received: "Received", refunded: "Refunded", refund_waiting: "Refund on its way" } as const;
export const WAY = { online: "Online", cash: "Cash", upi: "UPI", card: "Card", bank: "Bank transfer" } as const;
const rupees = (paise: number) => paise / 100;

export async function moneyCsv(actorId: string, input: DateRange, sheet: "payments" | "therapists") {
  const report = await money(input);
  await getDb().transaction((tx) => note(tx, actorId, "money_downloaded", { detail: `${sheet === "payments" ? "Payments" : "Therapists"}, ${report.from} to ${report.to}` }));
  if (sheet === "therapists") {
    return toCsv([
      ["Therapist", "Net amount (INR)", "Took place", "Did not come", "Cancelled", "To come or not marked"],
      ...report.therapists.map((t) => [t.name, rupees(t.netPaise), t.completed, t.missed, t.cancelled, t.toCome]),
    ]);
  }
  return toCsv([
    ["Date", "What", "Amount (INR)", "Paid by", "Booking", "Patient", "Therapist", "Session date", "Test payment"],
    ...report.rows.map((r) => [
      r.date, KIND[r.kind], rupees(r.kind === "received" ? r.amountPaise : -r.amountPaise), WAY[r.way], r.reference, r.patientName, r.therapistName,
      indiaDate(r.sessionAt), r.isTest ? "Yes" : "No",
    ]),
  ]);
}
