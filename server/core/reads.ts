import "server-only";
import { tidyName } from "@/lib/tidy";
import { and, asc, desc, eq, gte, inArray, isNull, lt, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import {
  accessLog, booking, bookingTopic, bookingWords, clinicPayment, intake, patientProfile, payment, slot, therapist, topic, user,
} from "@/db/schema";
import type {
  BookableTherapistDto, BookingOptionsDto, ClinicianSessionDetailDto, ClinicianSessionDto, CoordinatorBookingDetailDto,
  CoordinatorBookingDto, CoordinatorSlotDto, PatientBookingDto,
} from "@/lib/contracts";
import { NOT_SURE } from "@/lib/contracts";
import { bookingHistory } from "./activity";
import { joinWindowOpen } from "./bookings";
import { clinicFacts } from "./clinic";
import { onlineEnabled } from "./env";
import { AppError, parse } from "./errors";
import { feeFor, isOpen } from "./slots";
import { isBookable, shownTopics, toTherapist, topicLinks } from "./therapists";

export async function bookingOptions(): Promise<BookingOptionsDto> {
  const db = getDb();
  const online = onlineEnabled();
  const [topics, people, links, next] = await Promise.all([
    shownTopics(db),
    db.select().from(therapist).where(isBookable(db))
      .orderBy(asc(therapist.displayOrder), asc(therapist.name)),
    topicLinks(db),
    db.select({ therapistId: slot.therapistId, startsAt: sql<string>`min(${slot.startsAt})` })
      .from(slot).innerJoin(therapist, eq(therapist.id, slot.therapistId))
      .where(isOpen(db)).groupBy(slot.therapistId),
  ]);
  const therapists = people.map((t): BookableTherapistDto => {
    const person = toTherapist(t, links);
    const first = next.find((n) => n.therapistId === t.id);
    return {
      ...person, feeOnlinePaise: online ? person.feeOnlinePaise : null,
      nextFree: first ? new Date(first.startsAt).toISOString() : null,
    };
  });
  // A topic that nobody helps with yet would only lead to an empty list.
  const helped = new Set([NOT_SURE, ...therapists.flatMap((t) => t.topicSlugs)]);
  return { topics: topics.filter((t) => helped.has(t.slug)), therapists, onlineEnabled: online };
}

export async function patientBookings(patientId: string, bookingId?: string): Promise<PatientBookingDto[]> {
  if (bookingId !== undefined && !z.uuid().safeParse(bookingId).success) return [];
  const { changeHours, maxMoves } = await clinicFacts();
  const rows = await getDb()
    .select({ b: booking, s: slot, t: therapist, p: payment, intakeAt: intake.submittedAt })
    .from(booking)
    .innerJoin(slot, eq(slot.id, booking.slotId))
    .innerJoin(therapist, eq(therapist.id, slot.therapistId))
    .leftJoin(payment, eq(payment.bookingId, booking.id))
    .leftJoin(intake, eq(intake.bookingId, booking.id))
    .where(and(eq(booking.patientId, patientId), bookingId ? eq(booking.id, bookingId) : undefined))
    .orderBy(desc(slot.startsAt));
  const now = Date.now();
  return rows.map(({ b, s, t, p, intakeAt }) => {
    const closes = s.startsAt.getTime() - changeHours * 3_600_000;
    const expired = b.status === "held" && b.holdExpiresAt!.getTime() < now;
    const changeable = b.status === "confirmed" && now <= closes;
    return {
      id: b.id, reference: b.reference, status: expired ? "expired" : b.status,
      startsAt: s.startsAt.toISOString(), endsAt: s.endsAt.toISOString(), format: s.format, audioOnly: b.audioOnly,
      therapist: { slug: t.slug, name: tidyName(t.name), photoUrl: t.photoUrl },
      holdExpiresAt: b.holdExpiresAt?.toISOString() ?? null,
      payment: p && {
        amountPaise: p.amountPaise, status: p.status, paidAt: p.paidAt?.toISOString() ?? null, paymentId: p.paymentId, isTest: p.provider === "mock",
      },
      canCancel: changeable || (b.status === "held" && !expired),
      canReschedule: changeable && b.selfReschedules < maxMoves,
      changesCloseAt: new Date(closes).toISOString(),
      intakeSubmitted: intakeAt !== null,
      canJoin: b.status === "confirmed" && s.format === "online" && joinWindowOpen(s, now),
    };
  });
}

export interface DateRange { from: string; to: string }

function range(input: DateRange) {
  const data = parse(z.object({ from: z.iso.date(), to: z.iso.date() }), input);
  const start = new Date(`${data.from}T00:00:00+05:30`);
  const end = new Date(new Date(`${data.to}T00:00:00+05:30`).getTime() + 86_400_000);
  const days = (end.getTime() - start.getTime()) / 86_400_000;
  if (days < 1 || days > 62) throw new AppError("INVALID_INPUT", { to: "Choose a range of up to 62 days." });
  return { ...data, during: and(gte(slot.startsAt, start), lt(slot.startsAt, end)) };
}

export async function coordinatorBookings(actorId: string, dates: DateRange): Promise<CoordinatorBookingDto[]> {
  const { from, to, during } = range(dates);
  await getDb().insert(accessLog).values({ actorId, action: "bookings_listed", rangeFrom: from, rangeTo: to });
  return coordinatorRows(during);
}

/** The topics of one booking. A booking from before patients could choose more than one has only its first. */
async function topicsOf(bookingId: string, first: string): Promise<string[]> {
  const rows = await getDb().select({ label: topic.label }).from(bookingTopic)
    .innerJoin(topic, eq(topic.id, bookingTopic.topicId)).where(eq(bookingTopic.bookingId, bookingId)).orderBy(asc(bookingTopic.position));
  return rows.length > 0 ? rows.map((r) => r.label) : [first];
}

/**
 * One booking, whatever its date, with everything the admin may know. The topics are here and in no list.
 * Of the patient's own words the admin only learns that there are some.
 */
export async function coordinatorBooking(actorId: string, bookingId: string): Promise<CoordinatorBookingDetailDto | null> {
  if (!z.uuid().safeParse(bookingId).success) return null;
  const [found] = await coordinatorRows(eq(booking.id, bookingId));
  if (!found) return null;
  const db = getDb();
  await db.insert(accessLog).values({ actorId, action: "booking_viewed", bookingId });
  const [[more], history] = await Promise.all([
    db.select({
      patientId: booking.patientId, bookedAt: booking.createdAt, firstTopic: topic.label, wordsFor: bookingWords.bookingId,
      paidAt: payment.paidAt, refundedAt: payment.refundedAt, paymentId: payment.paymentId, provider: payment.provider,
      t: { feeClinicPaise: therapist.feeClinicPaise, feeOnlinePaise: therapist.feeOnlinePaise },
    }).from(booking).innerJoin(topic, eq(topic.id, booking.topicId)).innerJoin(slot, eq(slot.id, booking.slotId))
      .innerJoin(therapist, eq(therapist.id, slot.therapistId)).leftJoin(payment, eq(payment.bookingId, booking.id))
      .leftJoin(bookingWords, eq(bookingWords.bookingId, booking.id)).where(eq(booking.id, bookingId)),
    db.select({ patientId: booking.patientId }).from(booking).where(eq(booking.id, bookingId))
      .then(([row]) => bookingHistory(bookingId, row.patientId)),
  ]);
  return {
    ...found, patientId: more.patientId, topics: await topicsOf(bookingId, more.firstTopic), ownWords: more.wordsFor !== null,
    bookedAt: more.bookedAt.toISOString(), paidAt: more.paidAt?.toISOString() ?? null, refundedAt: more.refundedAt?.toISOString() ?? null,
    paymentId: more.paymentId, isTest: more.provider === "mock", usualFeePaise: feeFor(more.t, found.format), events: history,
  };
}

/** Never selects a topic or the private answers, so they are in none of the admin's lists. */
export async function coordinatorRows(which: SQL | undefined): Promise<CoordinatorBookingDto[]> {
  const rows = await getDb()
    .select({
      id: booking.id, reference: booking.reference, status: booking.status, format: slot.format, audioOnly: booking.audioOnly,
      startsAt: slot.startsAt, endsAt: slot.endsAt, therapistId: therapist.id, therapistName: therapist.name,
      patientName: patientProfile.fullName, patientEmail: user.email, patientPhone: patientProfile.phone,
      amountPaise: payment.amountPaise, paymentStatus: payment.status,
      intakeAt: intake.submittedAt, meetingUrl: booking.meetingUrl, hold: booking.holdExpiresAt,
      here: { id: clinicPayment.id, amountPaise: clinicPayment.amountPaise, method: clinicPayment.method, receivedOn: clinicPayment.receivedOn },
    })
    .from(booking)
    .innerJoin(slot, eq(slot.id, booking.slotId))
    .innerJoin(therapist, eq(therapist.id, slot.therapistId))
    .innerJoin(user, eq(user.id, booking.patientId))
    .innerJoin(patientProfile, eq(patientProfile.userId, booking.patientId))
    .leftJoin(payment, eq(payment.bookingId, booking.id))
    .leftJoin(clinicPayment, and(eq(clinicPayment.bookingId, booking.id), isNull(clinicPayment.removedAt)))
    .leftJoin(intake, eq(intake.bookingId, booking.id))
    .where(which).orderBy(asc(slot.startsAt));
  return rows.map(({ amountPaise, paymentStatus, intakeAt, startsAt, endsAt, hold, here, ...rest }) => ({
    ...rest, therapistName: tidyName(rest.therapistName), patientName: tidyName(rest.patientName),
    status: rest.status === "held" && hold! < new Date() ? "expired" : rest.status, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(),
    payment: amountPaise === null || paymentStatus === null ? null : { amountPaise, status: paymentStatus },
    clinicPayment: here,
    intakeSubmitted: intakeAt !== null,
  }));
}

/**
 * Open and booked times, of everyone or of one therapist. Patient names are left out unless a page
 * shows a schedule. For the admin that is recorded, like the list of bookings.
 */
export async function staffSlots(
  dates: DateRange,
  { therapistId, names = false, actorId }: { therapistId?: string; names?: boolean; actorId?: string } = {},
): Promise<CoordinatorSlotDto[]> {
  const { from, to, during } = range(dates);
  const db = getDb();
  if (names && actorId) await db.insert(accessLog).values({ actorId, action: "bookings_listed", rangeFrom: from, rangeTo: to });
  const rows = await db.select({ s: slot, therapistName: therapist.name }).from(slot)
    .innerJoin(therapist, eq(therapist.id, slot.therapistId))
    .where(and(during, isNull(slot.removedAt), therapistId ? eq(slot.therapistId, therapistId) : undefined))
    .orderBy(asc(slot.startsAt));
  if (rows.length === 0) return [];
  const busy = await db.select({
    id: booking.id, slotId: booking.slotId, status: booking.status, hold: booking.holdExpiresAt, patientName: patientProfile.fullName,
  })
    .from(booking).innerJoin(patientProfile, eq(patientProfile.userId, booking.patientId))
    .where(and(
      inArray(booking.slotId, rows.map((r) => r.s.id)),
      inArray(booking.status, ["held", "confirmed", "completed", "no_show"]),
    ));
  const now = new Date();
  const taken = new Map(busy.filter((b) => b.status !== "held" || b.hold! > now).map((b) => [b.slotId, b]));
  return rows.map(({ s, therapistName }) => {
    const b = taken.get(s.id);
    return {
      id: s.id, startsAt: s.startsAt.toISOString(), endsAt: s.endsAt.toISOString(), format: s.format,
      therapistId: s.therapistId, therapistName: tidyName(therapistName), booked: b !== undefined,
      session: names && b && b.status !== "held" ? { bookingId: b.id, patientName: tidyName(b.patientName) } : null,
    };
  });
}

function clinicianRows() {
  return getDb()
    .select({ b: booking, s: slot, patientName: patientProfile.fullName, topicLabel: topic.label, i: intake })
    .from(booking)
    .innerJoin(slot, eq(slot.id, booking.slotId))
    .innerJoin(therapist, eq(therapist.id, slot.therapistId))
    .innerJoin(patientProfile, eq(patientProfile.userId, booking.patientId))
    .innerJoin(topic, eq(topic.id, booking.topicId))
    .leftJoin(intake, eq(intake.bookingId, booking.id));
}
type ClinicianRow = Awaited<ReturnType<typeof clinicianRows>>[number];
/** Clinicians see a patient only while the session is theirs and not cancelled. */
const assignedTo = (clinicianId: string) =>
  and(eq(therapist.userId, clinicianId), inArray(booking.status, ["confirmed", "completed", "no_show"]));

const toSession = ({ b, s, patientName, i }: ClinicianRow): ClinicianSessionDto => ({
  id: b.id, reference: b.reference, status: b.status, startsAt: s.startsAt.toISOString(),
  endsAt: s.endsAt.toISOString(), format: s.format, audioOnly: b.audioOnly, patientName: tidyName(patientName),
  intakeSubmitted: i !== null, meetingUrl: b.meetingUrl,
});

export async function clinicianSchedule(clinicianId: string, dates: DateRange): Promise<ClinicianSessionDto[]> {
  const { during } = range(dates);
  const rows = await clinicianRows().where(and(assignedTo(clinicianId), during)).orderBy(asc(slot.startsAt));
  return rows.map(toSession);
}

export async function clinicianSession(clinicianId: string, bookingId: string): Promise<ClinicianSessionDetailDto | null> {
  if (!z.uuid().safeParse(bookingId).success) return null;
  const [row] = await clinicianRows().where(and(assignedTo(clinicianId), eq(booking.id, bookingId)));
  if (!row) return null;
  // Logged before the record is returned. If logging fails, nothing is shown.
  await getDb().insert(accessLog).values({ actorId: clinicianId, action: "session_viewed", bookingId });
  const { i } = row;
  const [earlier] = await getDb().select({ count: sql<number>`count(*)::int`, last: sql<string | null>`max(${slot.startsAt})` })
    .from(booking).innerJoin(slot, eq(slot.id, booking.slotId))
    .where(and(
      eq(booking.patientId, row.b.patientId), eq(slot.therapistId, row.s.therapistId),
      inArray(booking.status, ["confirmed", "completed"]), lt(slot.startsAt, row.s.startsAt), lt(slot.endsAt, sql`now()`),
    ));
  const [words] = await getDb().select({ words: bookingWords.words }).from(bookingWords).where(eq(bookingWords.bookingId, bookingId));
  return {
    ...toSession(row),
    topics: await topicsOf(bookingId, row.topicLabel),
    ownWords: words?.words ?? null,
    patientCity: row.b.patientCity,
    earlier: { count: earlier.count, last: earlier.last && new Date(earlier.last).toISOString() },
    intake: i && {
      whatBringsYou: i.whatBringsYou, goals: i.goals, previousSupport: i.previousSupport,
      emergencyContactName: i.emergencyContactName, emergencyContactPhone: i.emergencyContactPhone,
      submittedAt: i.submittedAt.toISOString(),
    },
  };
}
