/**
 * Removes what older browser tests left in the website's database: profiles, people and bookings the
 * tests made themselves. Everything else stays, also a booking that someone else made with a test profile.
 *   npm run test:clean
 */
import { pathToFileURL } from "node:url";
import { and, inArray, notInArray, or, sql } from "drizzle-orm";
import type { Db } from "../db";
import {
  accessLog, activity, booking, bookingEvent, clinicPayment, clinicSetting, consent, emailJob, intake, patientProfile, payment, slot, therapist, therapistApplication, therapistEdit, therapistEvent, user,
} from "../db/schema";
import { connect } from "./connect";

export async function cleanTests(db: Db) {
  return db.transaction(async (tx) => {
    const people = tx.select({ id: user.id }).from(user).where(sql`${user.email} ~ '^e2e-[0-9a-f]{8}-.*@example[.]com$'`);
    const profiles = await tx.select({ id: therapist.id }).from(therapist)
      .where(and(sql`${therapist.slug} ~ '^e2e-[0-9a-f]{8}-'`, sql`${therapist.isDemo}`));
    const made = profiles.map((t) => t.id);

    const old = (await tx.select({ id: booking.id }).from(booking).where(inArray(booking.patientId, people))).map((b) => b.id);
    if (old.length > 0) {
      for (const table of [accessLog, activity, emailJob, intake, consent, bookingEvent, payment, clinicPayment]) {
        await tx.delete(table).where(inArray(table.bookingId, old));
      }
      await tx.delete(booking).where(inArray(booking.id, old));
    }

    // What is left belongs to someone else, so the time and the profile it needs stay too.
    const inUse = sql`exists (select 1 from ${booking} where ${booking.slotId} = ${slot.id})
      or exists (select 1 from ${bookingEvent} where ${slot.id} in (${bookingEvent.fromSlotId}, ${bookingEvent.toSlotId}))`;
    const kept = made.length === 0 ? [] : [...new Set((await tx.select({ id: slot.therapistId }).from(slot)
      .where(and(inArray(slot.therapistId, made), sql`(${inUse})`))).map((s) => s.id))];
    if (made.length > 0) await tx.delete(slot).where(and(inArray(slot.therapistId, made), sql`not (${inUse})`));
    const gone = made.length === 0 ? [] : await tx.delete(therapist)
      .where(and(inArray(therapist.id, made), kept.length > 0 ? notInArray(therapist.id, kept) : undefined)).returning({ id: therapist.id });
    if (kept.length > 0) await tx.update(therapist).set({ published: false }).where(inArray(therapist.id, kept));

    await tx.update(bookingEvent).set({ actorId: null }).where(inArray(bookingEvent.actorId, people));
    await tx.delete(therapistApplication).where(inArray(therapistApplication.invitedBy, people));
    await tx.delete(therapistEdit).where(inArray(therapistEdit.requestedBy, people));
    await tx.update(therapistEdit).set({ decidedBy: null }).where(inArray(therapistEdit.decidedBy, people));
    await tx.delete(clinicPayment).where(inArray(clinicPayment.recordedBy, people));
    await tx.update(clinicSetting).set({ updatedBy: null }).where(inArray(clinicSetting.updatedBy, people));
    await tx.delete(activity).where(or(inArray(activity.actorId, people), inArray(activity.patientId, people)));
    await tx.delete(therapistEvent).where(inArray(therapistEvent.actorId, people));
    await tx.delete(accessLog).where(or(inArray(accessLog.actorId, people), inArray(accessLog.patientId, people)));
    await tx.delete(patientProfile).where(inArray(patientProfile.userId, people));
    const persons = await tx.delete(user).where(inArray(user.id, people)).returning({ id: user.id });
    return { profiles: gone.length, people: persons.length, bookings: old.length, hidden: kept.length };
  });
}

async function main() {
  const { db, close } = connect();
  const { profiles, people, bookings, hidden } = await cleanTests(db as unknown as Db);
  console.log(`Removed test leftovers: ${profiles} profiles, ${people} people, ${bookings} bookings.`);
  if (hidden > 0) console.log(`Kept but hid ${hidden} test profiles, because someone else has a booking with them.`);
  await close();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error("Failed:", error?.code ?? "unknown error");
    process.exit(1);
  });
}
