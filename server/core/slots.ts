import "server-only";
import { and, asc, eq, gt, inArray, isNull, lt, notExists, or, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, type Tx } from "@/db";
import { booking, slot, therapist } from "@/db/schema";
import type { CreateSlotsInput, SlotDto } from "@/lib/contracts";
import { BOOKING_CUTOFF_HOURS, GAP_MINUTES, SLOT_WINDOW_DAYS } from "@/lib/policy";
import { onlineEnabled } from "./env";
import { AppError, parse, pgCode } from "./errors";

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

/** null when there is no such published therapist. */
export async function openSlots(slug: string): Promise<SlotDto[] | null> {
  const db = getDb();
  const [t] = await db.select().from(therapist)
    .where(and(eq(therapist.slug, slug), eq(therapist.published, true)));
  if (!t) return null;
  const rows = await db.select().from(slot)
    .where(and(
      eq(slot.therapistId, t.id),
      isNull(slot.removedAt),
      gt(slot.startsAt, sql`now() + make_interval(hours => ${BOOKING_CUTOFF_HOURS})`),
      lt(slot.startsAt, sql`now() + make_interval(days => ${SLOT_WINDOW_DAYS})`),
      onlineEnabled() ? undefined : eq(slot.format, "clinic"),
      notExists(db.select({ one: sql`1` }).from(booking).where(and(eq(booking.slotId, slot.id), occupies))),
    ))
    .orderBy(asc(slot.startsAt));
  return rows.flatMap((s) => {
    const feePaise = feeFor(t, s.format);
    return feePaise === null ? [] : [{
      id: s.id, startsAt: s.startsAt.toISOString(), endsAt: s.endsAt.toISOString(),
      format: s.format, feePaise,
    }];
  });
}

const createSlotsSchema = z.object({
  therapistId: z.uuid(),
  format: z.enum(["clinic", "online"]),
  date: z.iso.date("Choose a date."),
  startTimes: z.array(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a time like 19:00."))
    .min(1, "Add at least one time.").max(20),
});

export async function createSlots(input: CreateSlotsInput) {
  const data = parse(createSlotsSchema, input);
  const db = getDb();
  const [t] = await db.select().from(therapist).where(eq(therapist.id, data.therapistId));
  if (!t) throw new AppError("NOT_FOUND");
  if (feeFor(t, data.format) === null) {
    throw new AppError("INVALID_INPUT", { format: "This therapist does not offer this format." });
  }
  const minutes = (n: number) => n * 60_000;
  const values = [...new Set(data.startTimes)].map((time) => {
    const startsAt = new Date(`${data.date}T${time}:00+05:30`);
    const endsAt = new Date(startsAt.getTime() + minutes(t.sessionMinutes));
    return {
      therapistId: t.id, format: data.format, startsAt, endsAt,
      blockedUntil: new Date(endsAt.getTime() + minutes(GAP_MINUTES)),
    };
  });
  if (values.some((v) => v.startsAt <= new Date())) {
    throw new AppError("INVALID_INPUT", { date: "Choose a time in the future." });
  }
  try {
    await db.insert(slot).values(values);
  } catch (error) {
    if (pgCode(error) === "23P01") throw new AppError("SLOT_OVERLAP");
    throw error;
  }
  return { created: values.length };
}

export async function removeSlot(slotId: string) {
  return getDb().transaction(async (tx) => {
    const [s] = await tx.select().from(slot).where(eq(slot.id, slotId)).for("update");
    if (!s || s.removedAt) throw new AppError("NOT_FOUND");
    if (await hasActiveBooking(tx, slotId)) throw new AppError("WRONG_STATE", undefined, "This time is booked.");
    await expireStaleHolds(tx, [slotId]);
    await tx.update(slot).set({ removedAt: sql`now()` }).where(eq(slot.id, slotId));
    return { removed: true as const };
  });
}
