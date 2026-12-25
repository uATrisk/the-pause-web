import "server-only";
import { and, asc, eq, gt, inArray, isNull, lt, notExists, or, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, type Db, type Tx } from "@/db";
import { booking, slot, therapist } from "@/db/schema";
import type { CreateSlotsInput, SlotDto } from "@/lib/contracts";
import { addDays, dayMonth, indiaDate, indiaToday, shortDay } from "@/lib/dates";
import { formatTime } from "@/lib/format";
import { BOOKING_CUTOFF_HOURS, GAP_MINUTES, MAX_REPEAT_WEEKS, SLOT_WINDOW_DAYS } from "@/lib/policy";
import { note } from "./activity";
import { onlineEnabled } from "./env";
import { AppError, parse, pgCode } from "./errors";
import { isBookable } from "./therapists";

/** Bookings that keep a slot busy right now. Holds that ran out do not count. */
const occupies = or(
  inArray(booking.status, ["confirmed", "completed", "no_show"]),
  and(eq(booking.status, "held"), gt(booking.holdExpiresAt, sql`now()`)),
);

export async function hasActiveBooking(tx: Tx, slotId: string) {
  const rows = await tx.select({ id: booking.id }).from(booking)
    .where(and(eq(booking.slotId, slotId), occupies)).limit(1);
  return rows.length > 0;
}

export async function expireStaleHolds(tx: Tx, slotIds: string[]) {
  await tx.update(booking)
    .set({ status: "expired", updatedAt: sql`now()` })
    .where(and(
      inArray(booking.slotId, slotIds),
      eq(booking.status, "held"),
      lt(booking.holdExpiresAt, sql`now()`),
    ));
}

export function feeFor(
  t: { feeClinicPaise: number | null; feeOnlinePaise: number | null },
  format: "clinic" | "online",
) {
  return format === "clinic" ? t.feeClinicPaise : t.feeOnlinePaise;
}

/** The first moment patients cannot book yet. Whole days in India, so the last day is never half full. */
export function windowEnd() {
  return new Date(`${addDays(indiaToday(), SLOT_WINDOW_DAYS + 1)}T00:00:00+05:30`);
}

/** The one rule for a time that patients can book now. The query must also join the therapist. */
export function isOpen(db: Db | Tx) {
  return and(
    isNull(slot.removedAt),
    gt(slot.startsAt, sql`now() + make_interval(hours => ${BOOKING_CUTOFF_HOURS})`),
    lt(slot.startsAt, windowEnd()),
    onlineEnabled() ? undefined : eq(slot.format, "clinic"),
    sql`case ${slot.format} when 'clinic' then ${therapist.feeClinicPaise} else ${therapist.feeOnlinePaise} end is not null`,
    notExists(db.select({ one: sql`1` }).from(booking).where(and(eq(booking.slotId, slot.id), occupies))),
  );
}

/** null when there is no such published therapist. */
export async function openSlots(slug: string): Promise<SlotDto[] | null> {
  const db = getDb();
  const [t] = await db.select().from(therapist)
    .where(and(eq(therapist.slug, slug), isBookable(db)));
  if (!t) return null;
  const rows = await db.select({ s: slot }).from(slot).innerJoin(therapist, eq(therapist.id, slot.therapistId))
    .where(and(eq(slot.therapistId, t.id), isOpen(db)))
    .orderBy(asc(slot.startsAt));
  return rows.map(({ s }) => ({
    id: s.id, startsAt: s.startsAt.toISOString(), endsAt: s.endsAt.toISOString(), format: s.format, feePaise: feeFor(t, s.format)!,
  }));
}

const createSlotsSchema = z.object({
  therapistId: z.uuid(),
  format: z.enum(["clinic", "online"]),
  date: z.iso.date("Choose a date."),
  startTimes: z.array(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a time like 19:00."))
    .min(1, "Add at least one time.").max(20),
  weeks: z.number().int().min(1).max(MAX_REPEAT_WEEKS).default(1),
});

/** Start, end and the moment the therapist is free again. */
function timesOf(date: string, time: string, sessionMinutes: number) {
  const startsAt = new Date(`${date}T${time}:00+05:30`);
  const endsAt = new Date(startsAt.getTime() + sessionMinutes * 60_000);
  return { startsAt, endsAt, blockedUntil: new Date(endsAt.getTime() + GAP_MINUTES * 60_000) };
}

export async function createSlots(actorId: string, input: CreateSlotsInput) {
  const data = parse(createSlotsSchema, input);
  const db = getDb();
  const [t] = await db.select().from(therapist).where(eq(therapist.id, data.therapistId));
  if (!t) throw new AppError("NOT_FOUND");
  if (feeFor(t, data.format) === null) {
    throw new AppError("INVALID_INPUT", { format: "This therapist does not offer this format." });
  }
  const dates = Array.from({ length: data.weeks }, (_, week) => addDays(data.date, week * 7));
  const values = dates.flatMap((date) => [...new Set(data.startTimes)].map((time) => ({
    therapistId: t.id, format: data.format, ...timesOf(date, time, t.sessionMinutes),
  })));
  if (values.some((v) => v.startsAt <= new Date())) {
    throw new AppError("INVALID_INPUT", { date: "Choose a time in the future." });
  }
  try {
    await db.transaction(async (tx) => {
      await tx.insert(slot).values(values);
      await note(tx, actorId, "times_added", {
        therapistId: t.id, detail: values.length === 1 ? shortTime(values[0].startsAt) : `${values.length} times from ${dayMonth(data.date)}`,
      });
    });
  } catch (error) {
    if (pgCode(error) === "23P01") throw new AppError("SLOT_OVERLAP");
    throw error;
  }
  return { created: values.length };
}

/** Takes an open time away. With `therapistId`, only when it is that therapist's own. */
async function takeAway(tx: Tx, slotId: string, therapistId?: string) {
  const [s] = await tx.select().from(slot).where(eq(slot.id, slotId)).for("update");
  if (!s || s.removedAt || (therapistId && s.therapistId !== therapistId)) throw new AppError("NOT_FOUND");
  if (await hasActiveBooking(tx, slotId)) throw new AppError("WRONG_STATE", undefined, "This time is booked.");
  await expireStaleHolds(tx, [slotId]);
  await tx.update(slot).set({ removedAt: sql`now()` }).where(eq(slot.id, slotId));
  return s;
}

const shortTime = (at: Date) => `${shortDay(indiaDate(at))}, ${formatTime(at.toISOString())}`;

export async function removeSlot(actorId: string, slotId: string, therapistId?: string) {
  return getDb().transaction(async (tx) => {
    const old = await takeAway(tx, slotId, therapistId);
    await note(tx, actorId, "time_removed", { therapistId: old.therapistId, detail: shortTime(old.startsAt) });
    return { removed: true as const };
  });
}

const changeSlotSchema = z.object({
  slotId: z.uuid(),
  date: z.iso.date("Choose a date."),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Choose a time."),
});

/**
 * Moves an open time. The old one is removed and a new one made, because cancelled bookings
 * still point at the old one and must keep their date.
 */
export async function changeSlot(actorId: string, input: { slotId: string; date: string; time: string }, therapistId?: string) {
  const data = parse(changeSlotSchema, input);
  try {
    return await getDb().transaction(async (tx) => {
      const old = await takeAway(tx, data.slotId, therapistId);
      const [t] = await tx.select().from(therapist).where(eq(therapist.id, old.therapistId));
      const times = timesOf(data.date, data.time, t.sessionMinutes);
      if (times.startsAt <= new Date()) throw new AppError("INVALID_INPUT", { time: "Choose a time in the future." });
      await tx.insert(slot).values({ therapistId: old.therapistId, format: old.format, ...times });
      await note(tx, actorId, "time_changed", { therapistId: old.therapistId, detail: `${shortTime(old.startsAt)} to ${shortTime(times.startsAt)}` });
      return { startsAt: times.startsAt.toISOString() };
    });
  } catch (error) {
    if (pgCode(error) === "23P01") throw new AppError("SLOT_OVERLAP");
    throw error;
  }
}
