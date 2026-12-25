import "server-only";
import { tidyName } from "@/lib/tidy";
import { randomInt, randomUUID } from "node:crypto";
import { and, desc, eq, gt, inArray, lt, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, type Tx } from "@/db";
import {
  booking, bookingEvent, bookingTopic, bookingWords, consent, emailJob, intake, patientProfile, payment, slot, therapist,
  topic, user,
} from "@/db/schema";
import {
  MAX_OWN_WORDS, MAX_TOPICS, NOT_SURE, NOTICE_VERSIONS, type BookForPatientInput, type CheckoutDto, type IntakeInput, type MyDetailsInput, type StartBookingInput,
} from "@/lib/contracts";
import { tidyLines } from "@/lib/tidy";
import { helps } from "@/lib/booking/match";
import { BOOKING_CUTOFF_HOURS, HOLD_MINUTES, JOIN_EARLY_MINUTES } from "@/lib/policy";
import { clinicFacts } from "./clinic";
import { queueEmail } from "./email";
import { onlineEnabled, paymentConfig } from "./env";
import { AppError, parse, pgCode } from "./errors";
import { indianPhone as phone, mustBeTrue, personName, typed as text } from "./inputs";
import { ensureOrder, processRefunds } from "./payments";
import { expireStaleHolds, feeFor, windowEnd } from "./slots";
import { isBookable, topicLinks } from "./therapists";

const HOUR = 3_600_000;
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const newReference = () =>
  `TP-${Array.from({ length: 7 }, () => LETTERS[randomInt(LETTERS.length)]).join("")}`;

const city = text(80, "Enter your city.");

const startSchema = z.object({
  slotId: z.uuid(),
  topicSlugs: z.array(z.string().min(1).max(60)).min(1, "Choose at least one topic.").transform((slugs) => [...new Set(slugs)])
    .pipe(z.array(z.string()).max(MAX_TOPICS, `Choose up to ${MAX_TOPICS} topics.`)),
  ownWords: z.string().transform(tidyLines).pipe(z.string().max(MAX_OWN_WORDS, `Use up to ${MAX_OWN_WORDS} letters.`)).default(""),
  fullName: personName("Enter your full name."),
  phone,
  isAdult: mustBeTrue("Online booking is only for people aged 18 or older."),
  isInIndia: mustBeTrue("We can only offer sessions to people who are in India."),
  audioOnly: z.boolean().default(false),
  feePaise: z.number().int(),
  consents: z.object({
    privacy: mustBeTrue("Please read and accept the privacy notice."),
    treatment: mustBeTrue("Please give your consent to continue."),
    telehealth: z.boolean(),
  }),
});

/** Locks the slots in one fixed order, so two requests can never wait on each other. */
async function lockSlots(tx: Tx, ids: string[]) {
  return tx.select().from(slot).where(inArray(slot.id, [...new Set(ids)])).orderBy(slot.id).for("update");
}

async function assertNoClash(tx: Tx, patientId: string, at: { startsAt: Date; endsAt: Date }, ignore: string[]) {
  const rows = await tx.select({ id: booking.id }).from(booking)
    .innerJoin(slot, eq(slot.id, booking.slotId))
    .where(and(
      eq(booking.patientId, patientId),
      eq(booking.status, "confirmed"),
      lt(slot.startsAt, at.endsAt),
      gt(slot.endsAt, at.startsAt),
    ));
  if (rows.some((r) => !ignore.includes(r.id))) throw new AppError("BOOKING_CLASH");
}

/** What the clinic calls the patient and where it reaches them. */
export async function saveDetails(patientId: string, input: MyDetailsInput) {
  const data = parse(z.object({ fullName: startSchema.shape.fullName, phone }), input);
  await getDb().insert(patientProfile).values({ userId: patientId, ...data })
    .onConflictDoUpdate({ target: patientProfile.userId, set: { ...data, updatedAt: sql`now()` } });
}

/** The chosen topics in order, and the patient's own words in a table that only the therapist's page reads. */
async function setReasons(tx: Tx, bookingId: string, topicIds: string[], ownWords: string) {
  await tx.delete(bookingTopic).where(eq(bookingTopic.bookingId, bookingId));
  await tx.insert(bookingTopic).values(topicIds.map((topicId, position) => ({ bookingId, topicId, position })));
  await tx.delete(bookingWords).where(eq(bookingWords.bookingId, bookingId));
  if (ownWords) await tx.insert(bookingWords).values({ bookingId, words: ownWords });
}

export async function startBooking(
  patient: { id: string; email: string },
  input: StartBookingInput,
): Promise<CheckoutDto> {
  const data = parse(startSchema, input);
  const provider = paymentConfig().mode;
  const db = getDb();

  let held;
  try {
    held = await db.transaction(async (tx) => {
      // One person's requests run one at a time.
      await tx.select({ id: user.id }).from(user).where(eq(user.id, patient.id)).for("update");
      const oldHolds = await tx.select().from(booking)
        .where(and(eq(booking.patientId, patient.id), eq(booking.status, "held")));
      const locked = await lockSlots(tx, [data.slotId, ...oldHolds.map((h) => h.slotId)]);
      const s = locked.find((row) => row.id === data.slotId);
      if (!s || s.removedAt || s.startsAt.getTime() < Date.now() + BOOKING_CUTOFF_HOURS * HOUR || s.startsAt >= windowEnd()) {
        throw new AppError("SLOT_TAKEN");
      }
      if (s.format === "online" && !onlineEnabled()) throw new AppError("SLOT_TAKEN");
      if (s.format === "online" && !data.consents.telehealth) {
        throw new AppError("INVALID_INPUT", {
          "consents.telehealth": "Please give your consent for an online session.",
        });
      }

      const [chosen] = await tx.select().from(therapist).where(and(eq(therapist.id, s.therapistId), isBookable(tx)));
      const topics = await tx.select({ id: topic.id, slug: topic.slug }).from(topic)
        .where(and(inArray(topic.slug, data.topicSlugs), eq(topic.hidden, false)));
      const topicSlugs = chosen ? (await topicLinks(tx, chosen.id)).map((link) => link.slug) : [];
      if (!chosen || topics.length !== data.topicSlugs.length || !helps({ topicSlugs }, data.topicSlugs)) {
        throw new AppError("INVALID_INPUT", { topicSlugs: "Please choose your topics again." });
      }
      const topicIds = data.topicSlugs.map((slug) => topics.find((t) => t.slug === slug)!.id);
      // The box for own words is only there beside "Something else", and only while the clinic wants it.
      const ownWords = data.topicSlugs.includes(NOT_SURE) && (await clinicFacts(tx)).ownWords ? data.ownWords : "";
      const amountPaise = feeFor(chosen, s.format);
      if (amountPaise === null) throw new AppError("SLOT_TAKEN");

      await tx.insert(patientProfile)
        .values({ userId: patient.id, fullName: data.fullName, phone: data.phone })
        .onConflictDoUpdate({
          target: patientProfile.userId,
          set: { fullName: data.fullName, phone: data.phone, updatedAt: sql`now()` },
        });

      await expireStaleHolds(tx, locked.map((row) => row.id));
      const live = await tx.select().from(booking)
        .where(and(eq(booking.patientId, patient.id), eq(booking.status, "held")));
      // Pressing "Pay" again on the same slot continues the same booking.
      const same = live.find((h) => h.slotId === s.id);
      const others = live.filter((h) => h.slotId !== s.id).map((h) => h.id);
      const [started] = same ? await tx.select().from(payment).where(eq(payment.bookingId, same.id)) : [];
      // A time that is already kept keeps its fee. Nobody pays another fee than the one they saw.
      const due = started?.amountPaise ?? amountPaise;
      if (due !== data.feePaise) throw new AppError("FEE_CHANGED", { feePaise: String(due) });
      if (others.length > 0) {
        await tx.update(booking).set({ status: "expired", updatedAt: sql`now()` })
          .where(inArray(booking.id, others));
      }
      await assertNoClash(tx, patient.id, s, []);
      const audioOnly = s.format === "online" && data.audioOnly;

      if (same) {
        await tx.update(booking).set({ topicId: topicIds[0], audioOnly }).where(eq(booking.id, same.id));
        await setReasons(tx, same.id, topicIds, ownWords);
        return { booking: same, payment: started };
      }

      const [created] = await tx.insert(booking).values({
        reference: newReference(),
        patientId: patient.id,
        slotId: s.id,
        topicId: topicIds[0],
        patientCity: "",
        audioOnly,
        holdExpiresAt: new Date(Date.now() + HOLD_MINUTES * 60_000),
      }).returning();
      await setReasons(tx, created.id, topicIds, ownWords);
      const [p] = await tx.insert(payment)
        .values({ bookingId: created.id, provider, amountPaise }).returning();
      const kinds = ["privacy", "treatment", ...(s.format === "online" ? ["telehealth"] : [])] as
        (keyof typeof NOTICE_VERSIONS)[];
      await tx.insert(consent).values(kinds.map((kind) => ({
        bookingId: created.id, patientId: patient.id, kind, noticeVersion: NOTICE_VERSIONS[kind],
      })));
      await tx.insert(bookingEvent).values({ bookingId: created.id, kind: "held", actorId: patient.id, toSlotId: s.id });
      return { booking: created, payment: p };
    });
  } catch (error) {
    if (pgCode(error) === "23505") throw new AppError("SLOT_TAKEN");
    throw error;
  }

  return checkoutFor(held, { name: data.fullName, email: patient.email, contact: data.phone });
}

const staffBookingSchema = z.object({
  slotId: z.uuid(),
  fullName: personName("Type the patient’s name."),
  phone,
  email: z.string().trim().toLowerCase().pipe(z.email("Type a full email address.")),
  audioOnly: z.boolean().default(false),
  agreed: mustBeTrue("Ask the patient first."),
});

/** The clinic books an open time for someone who called or sent a message. Nothing is paid online. */
export async function bookForPatient(actorId: string, input: BookForPatientInput) {
  const data = parse(staffBookingSchema, input);
  try {
    return await getDb().transaction(async (tx) => {
      await tx.insert(user).values({ id: randomUUID(), email: data.email, name: "", emailVerified: false }).onConflictDoNothing({ target: user.email });
      const [patient] = await tx.select().from(user).where(eq(user.email, data.email)).for("update");
      if (patient.role === "clinician") throw new AppError("INVALID_INPUT", { email: "This is a therapist’s login. Use the patient’s own email." });
      const [s] = await lockSlots(tx, [data.slotId]);
      if (!s || s.removedAt || s.startsAt <= new Date()) throw new AppError("SLOT_TAKEN");
      await expireStaleHolds(tx, [s.id]);
      await assertNoClash(tx, patient.id, s, []);
      // The clinic never picks a topic for a patient, so the least telling one stands in.
      const [subject] = await tx.select({ id: topic.id }).from(topic).orderBy(sql`${topic.slug} = ${NOT_SURE} desc`, desc(topic.displayOrder)).limit(1);
      // Someone who has booked before keeps the name and number they gave themselves.
      await tx.insert(patientProfile).values({ userId: patient.id, fullName: data.fullName, phone: data.phone }).onConflictDoNothing();
      const [profile] = await tx.select().from(patientProfile).where(eq(patientProfile.userId, patient.id));
      const [b] = await tx.insert(booking).values({
        reference: newReference(), patientId: patient.id, slotId: s.id, topicId: subject.id, status: "confirmed", patientCity: "",
        audioOnly: s.format === "online" && data.audioOnly,
      }).returning();
      await setReasons(tx, b.id, [subject.id], "");
      await tx.insert(bookingEvent).values({ bookingId: b.id, kind: "booked_by_clinic", actorId, toSlotId: s.id });
      await queueEmail(tx, b.id, "confirmed", "once");
      return { bookingId: b.id, patientName: tidyName(profile.fullName) };
    });
  } catch (error) {
    if (pgCode(error) === "23505") throw new AppError("SLOT_TAKEN");
    throw error;
  }
}

async function checkoutFor(
  held: { booking: typeof booking.$inferSelect; payment: typeof payment.$inferSelect },
  prefill: CheckoutDto["prefill"],
): Promise<CheckoutDto> {
  // The order is made outside the transaction, so a slow answer never holds locks.
  const orderId = await ensureOrder(held.payment);
  const config = paymentConfig();
  return {
    bookingId: held.booking.id,
    reference: held.booking.reference,
    provider: held.payment.provider,
    keyId: config.mode === "razorpay" ? config.keyId : null,
    orderId,
    amountPaise: held.payment.amountPaise,
    currency: "INR",
    holdExpiresAt: held.booking.holdExpiresAt!.toISOString(),
    prefill,
  };
}

/** The payment for a time this patient still holds, for when they closed the booking page. */
export async function resumePayment(patient: { id: string; email: string }, bookingId: string): Promise<CheckoutDto> {
  const [row] = await getDb().select({ booking, payment, profile: patientProfile }).from(booking)
    .innerJoin(payment, eq(payment.bookingId, booking.id))
    .innerJoin(patientProfile, eq(patientProfile.userId, booking.patientId))
    .where(and(eq(booking.id, bookingId), eq(booking.patientId, patient.id)));
  if (!row) throw new AppError("NOT_FOUND");
  if (row.booking.status !== "held" || row.payment.status !== "created") throw new AppError("WRONG_STATE");
  if (row.booking.holdExpiresAt! <= new Date()) throw new AppError("SLOT_TAKEN");
  return checkoutFor(row, { name: row.profile.fullName, email: patient.email, contact: row.profile.phone });
}

/** Who is acting. Patients are tied to their own bookings and to the cut-offs. */
export type Actor = { id: string; role: "patient" | "coordinator" };

async function findOwned(tx: Tx, actor: Actor, bookingId: string) {
  const [b] = await tx.select().from(booking)
    .where(and(eq(booking.id, bookingId), actor.role === "patient" ? eq(booking.patientId, actor.id) : undefined))
    .for("update");
  if (!b) throw new AppError("NOT_FOUND");
  return b;
}

const tooLate = (startsAt: Date, changeHours: number) => startsAt.getTime() - Date.now() < changeHours * HOUR;

export async function cancelBooking(actor: Actor, bookingId: string, staffRefund = true) {
  const refundPaise = await getDb().transaction(async (tx) => {
    const b = await findOwned(tx, actor, bookingId);
    const [s] = await tx.select().from(slot).where(eq(slot.id, b.slotId));
    if (b.status !== "held" && b.status !== "confirmed") throw new AppError("WRONG_STATE");
    if (b.status === "confirmed" && actor.role === "patient" && tooLate(s.startsAt, (await clinicFacts(tx)).changeHours)) throw new AppError("TOO_LATE");

    const [p] = await tx.select().from(payment).where(eq(payment.bookingId, b.id)).for("update");
    const refund = p?.status === "paid" && (actor.role === "patient" || staffRefund);
    if (refund) await tx.update(payment).set({ status: "refund_pending" }).where(eq(payment.id, p.id));
    await tx.update(booking)
      .set({ status: "cancelled", holdExpiresAt: null, meetingUrl: null, updatedAt: sql`now()` })
      .where(eq(booking.id, b.id));
    await tx.insert(bookingEvent)
      .values({ bookingId: b.id, kind: "cancelled", actorId: actor.id, fromSlotId: b.slotId });
    if (b.status === "confirmed") {
      await dropUnsentEmails(tx, b.id, ["confirmed"]);
      await queueEmail(tx, b.id, "cancelled", "once");
    }
    return { amount: refund ? p.amountPaise : 0, orderId: p?.orderId };
  });
  if (refundPaise.amount > 0 && refundPaise.orderId) await processRefunds(refundPaise.orderId);
  return { refundPaise: refundPaise.amount };
}

/** Old emails that have not gone out yet would now be wrong. */
async function dropUnsentEmails(tx: Tx, bookingId: string, also: "confirmed"[] = []) {
  await tx.delete(emailJob).where(and(eq(emailJob.bookingId, bookingId), sql`${emailJob.sentAt} is null`,
    inArray(emailJob.kind, ["reminder", "link_ready", "rescheduled", ...also])));
}

export async function rescheduleBooking(actor: Actor, bookingId: string, newSlotId: string) {
  try {
    return await getDb().transaction(async (tx) => {
      const [peek] = await tx.select({ slotId: booking.slotId, patientId: booking.patientId })
        .from(booking).where(eq(booking.id, bookingId));
      if (!peek) throw new AppError("NOT_FOUND");
      if (actor.role === "patient" && peek.patientId !== actor.id) throw new AppError("NOT_FOUND");
      await tx.select({ id: user.id }).from(user).where(eq(user.id, peek.patientId)).for("update");
      const locked = await lockSlots(tx, [peek.slotId, newSlotId]);
      const b = await findOwned(tx, actor, bookingId);
      const from = locked.find((s) => s.id === b.slotId);
      const to = locked.find((s) => s.id === newSlotId);
      if (b.status !== "confirmed" || !from) throw new AppError("WRONG_STATE");
      if (from.id === newSlotId) throw new AppError("INVALID_INPUT", { newSlotId: "This is the time you already have." });

      const self = actor.role === "patient";
      const { changeHours, maxMoves } = await clinicFacts(tx);
      if (self && tooLate(from.startsAt, changeHours)) throw new AppError("TOO_LATE");
      if (self && b.selfReschedules >= maxMoves) throw new AppError("LIMIT_REACHED");
      const earliest = Date.now() + (self ? BOOKING_CUTOFF_HOURS * HOUR : 0);
      if (!to || to.removedAt || to.startsAt.getTime() < earliest) throw new AppError("SLOT_TAKEN");
      if (self && to.startsAt >= windowEnd()) throw new AppError("SLOT_TAKEN");
      if (to.therapistId !== from.therapistId || to.format !== from.format) {
        throw new AppError("INVALID_INPUT", { newSlotId: "Choose a time with the same therapist and format." });
      }
      await assertNoClash(tx, b.patientId, to, [b.id]);
      await expireStaleHolds(tx, [to.id]);
      await tx.update(booking).set({
        slotId: to.id,
        meetingUrl: null, // each session needs its own private link
        locationConfirmedAt: null,
        selfReschedules: b.selfReschedules + (self ? 1 : 0),
        updatedAt: sql`now()`,
      }).where(eq(booking.id, b.id));
      const [event] = await tx.insert(bookingEvent).values({
        bookingId: b.id, kind: "rescheduled", actorId: actor.id, fromSlotId: from.id, toSlotId: to.id,
      }).returning({ id: bookingEvent.id });
      await dropUnsentEmails(tx, b.id);
      await queueEmail(tx, b.id, "rescheduled", event.id);
      return { startsAt: to.startsAt.toISOString() };
    });
  } catch (error) {
    if (pgCode(error) === "23505") throw new AppError("SLOT_TAKEN");
    throw error;
  }
}

/** Video or audio only, for an online session that is not over. The private link stays the same. */
export async function setAudioOnly(actor: Actor, bookingId: string, audioOnly: boolean) {
  return getDb().transaction(async (tx) => {
    const b = await findOwned(tx, actor, bookingId);
    const [s] = await tx.select().from(slot).where(eq(slot.id, b.slotId));
    if (b.status !== "confirmed" || s.format !== "online" || s.endsAt <= new Date()) throw new AppError("WRONG_STATE");
    if (b.audioOnly !== audioOnly) {
      await tx.update(booking).set({ audioOnly, updatedAt: sql`now()` }).where(eq(booking.id, b.id));
      await tx.insert(bookingEvent).values({ bookingId: b.id, kind: audioOnly ? "audio_chosen" : "video_chosen", actorId: actor.id });
    }
    return { audioOnly };
  });
}

const answer = z.string().trim().max(4000, "This is too long.").default("");

/** Every question can be left empty. A phone number that is given must still be a real one. */
const intakeSchema = z.object({
  whatBringsYou: answer,
  goals: answer,
  previousSupport: answer,
  emergencyContactName: z.string().trim().max(100, "This is too long.").default(""),
  emergencyContactPhone: z.union([z.string().trim().length(0), phone], { error: "Enter a 10-digit Indian mobile number, or leave it empty." }).default(""),
});

const isEmpty = (value: unknown) => typeof value !== "string" || value.trim() === "";

/** The answers are never shown to the patient again, so what they leave empty the second time stays as it was. */
export async function submitIntake(patientId: string, bookingId: string, input: IntakeInput) {
  return getDb().transaction(async (tx) => {
    const b = await findOwned(tx, { id: patientId, role: "patient" }, bookingId);
    if (b.status !== "confirmed") throw new AppError("WRONG_STATE");
    const [before] = await tx.select().from(intake).where(eq(intake.bookingId, bookingId));
    const fields = Object.keys(intakeSchema.shape) as (keyof IntakeInput)[];
    const data = parse(intakeSchema, before
      ? Object.fromEntries(fields.map((name) => [name, isEmpty(input?.[name]) ? before[name] : input[name]]))
      : input);
    if (Object.values(data).every(isEmpty)) throw new AppError("INVALID_INPUT", { form: "Nothing is written yet. You can also skip this." });
    await tx.insert(intake).values({ bookingId, ...data })
      .onConflictDoUpdate({ target: intake.bookingId, set: { ...data, submittedAt: sql`now()` } });
    return { submitted: true as const };
  });
}

export function joinWindowOpen(s: { startsAt: Date; endsAt: Date }, now = Date.now()) {
  return now >= s.startsAt.getTime() - JOIN_EARLY_MINUTES * 60_000 && now < s.endsAt.getTime();
}

const joinSchema = z.object({
  bookingId: z.uuid(), city,
  isInIndia: mustBeTrue("Sessions are only for people who are in India right now. Please contact the clinic."),
});

export async function joinSession(patientId: string, input: { bookingId: string; city: string; isInIndia: boolean }) {
  const data = parse(joinSchema, input);
  return getDb().transaction(async (tx) => {
    const b = await findOwned(tx, { id: patientId, role: "patient" }, data.bookingId);
    const [s] = await tx.select().from(slot).where(eq(slot.id, b.slotId));
    if (b.status !== "confirmed" || s.format !== "online" || s.endsAt <= new Date()) throw new AppError("WRONG_STATE");
    if (!joinWindowOpen(s)) throw new AppError("TOO_EARLY");
    if (!b.meetingUrl) throw new AppError("LINK_NOT_READY");
    await tx.update(booking).set({ patientCity: data.city, locationConfirmedAt: sql`now()` })
      .where(eq(booking.id, b.id));
    return { url: b.meetingUrl };
  });
}

/** With `therapistId`, only for that therapist's own session. */
export async function setMeetingUrl(actorId: string, bookingId: string, url: string, therapistId?: string) {
  const data = parse(z.object({
    url: z.url({ protocol: /^https$/, error: "Paste a link that starts with https://" }).max(1000),
  }), { url });
  return getDb().transaction(async (tx) => {
    const b = await findOwned(tx, { id: actorId, role: "coordinator" }, bookingId);
    const [s] = await tx.select().from(slot).where(eq(slot.id, b.slotId));
    if (therapistId && s.therapistId !== therapistId) throw new AppError("NOT_FOUND");
    if (b.status !== "confirmed" || s.format !== "online") throw new AppError("WRONG_STATE");
    const [shared] = await tx.select({ id: booking.id }).from(booking)
      .where(and(eq(booking.meetingUrl, data.url), ne(booking.id, b.id))).limit(1);
    if (shared) throw new AppError("INVALID_INPUT", { url: "Another booking uses this link. Each session needs its own." });
    await tx.update(booking).set({ meetingUrl: data.url, updatedAt: sql`now()` }).where(eq(booking.id, b.id));
    const [event] = await tx.insert(bookingEvent).values({ bookingId: b.id, kind: "link_set", actorId })
      .returning({ id: bookingEvent.id });
    // Moving clears the link, so a new time always gets its own email. Correcting a link does not send another.
    if (!b.meetingUrl) await queueEmail(tx, b.id, "link_ready", event.id);
    return { saved: true as const };
  });
}

export async function recordOutcome(
  actor: { id: string; role: "clinician" | "coordinator" },
  bookingId: string,
  outcome: "completed" | "no_show",
) {
  return getDb().transaction(async (tx) => {
    const [row] = await tx.select({ b: booking, startsAt: slot.startsAt, clinicianId: therapist.userId })
      .from(booking)
      .innerJoin(slot, eq(slot.id, booking.slotId))
      .innerJoin(therapist, eq(therapist.id, slot.therapistId))
      .where(eq(booking.id, bookingId)).for("update", { of: booking });
    if (!row || (actor.role === "clinician" && row.clinicianId !== actor.id)) throw new AppError("NOT_FOUND");
    if (!["confirmed", "completed", "no_show"].includes(row.b.status) || row.startsAt > new Date()) {
      throw new AppError("WRONG_STATE");
    }
    await tx.update(booking).set({ status: outcome, updatedAt: sql`now()` }).where(eq(booking.id, bookingId));
    await tx.insert(bookingEvent).values({ bookingId, kind: outcome, actorId: actor.id });
    return { status: outcome };
  });
}

/** Daily housekeeping, used by the cron route. */
export async function queueReminders() {
  await getDb().transaction(async (tx) => {
    const due = await tx.select({ id: booking.id, slotId: slot.id }).from(booking)
      .innerJoin(slot, eq(slot.id, booking.slotId))
      .where(and(
        eq(booking.status, "confirmed"),
        gt(slot.startsAt, sql`now()`),
        lt(slot.startsAt, sql`now() + interval '24 hours'`),
      ));
    for (const b of due) await queueEmail(tx, b.id, "reminder", b.slotId);
  });
}

export async function expireOldHolds() {
  const db = getDb();
  await db.update(booking).set({ status: "expired", updatedAt: sql`now()` })
    .where(and(eq(booking.status, "held"), lt(booking.holdExpiresAt, sql`now()`)));
  // Nobody will read the words of a booking that was never paid. A late payment can still arrive for a few days.
  await db.delete(bookingWords).where(inArray(bookingWords.bookingId,
    db.select({ id: booking.id }).from(booking).where(and(eq(booking.status, "expired"), lt(booking.createdAt, sql`now() - interval '7 days'`)))));
}
