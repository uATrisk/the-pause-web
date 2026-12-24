import "server-only";
import { tidyName } from "@/lib/tidy";
import { and, asc, desc, eq, gte, inArray, isNull, lt, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import {
  accessLog, booking, intake, patientProfile, payment, slot, therapist, therapistTopic, topic, user,
} from "@/db/schema";
import type {
  BookableTherapistDto, BookingOptionsDto, ClinicianSessionDetailDto, ClinicianSessionDto, CoordinatorBookingDto,
  CoordinatorSlotDto, PatientBookingDto,
} from "@/lib/contracts";
import { CHANGE_CUTOFF_HOURS, MAX_RESCHEDULES } from "@/lib/policy";
import { joinWindowOpen } from "./bookings";
import { onlineEnabled } from "./env";
import { AppError, parse } from "./errors";
import { isOpen } from "./slots";
import { isBookable, toTherapist } from "./therapists";

export async function bookingOptions(): Promise<BookingOptionsDto> {
  const db = getDb();
  const online = onlineEnabled();
  const [topics, people, links, next] = await Promise.all([
    db.select({ slug: topic.slug, label: topic.label }).from(topic).orderBy(asc(topic.displayOrder)),
    db.select().from(therapist).where(isBookable(db))
      .orderBy(asc(therapist.displayOrder), asc(therapist.name)),
    db.select({ therapistId: therapistTopic.therapistId, slug: topic.slug })
      .from(therapistTopic).innerJoin(topic, eq(topic.id, therapistTopic.topicId)),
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
  return { topics, therapists, onlineEnabled: online };
}

export async function patientBookings(patientId: string, bookingId?: string): Promise<PatientBookingDto[]> {
  if (bookingId !== undefined && !z.uuid().safeParse(bookingId).success) return [];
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
    const closes = s.startsAt.getTime() - CHANGE_CUTOFF_HOURS * 3_600_000;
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
      canReschedule: changeable && b.selfReschedules < MAX_RESCHEDULES,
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

/** One booking, whatever its date. */
export async function coordinatorBooking(actorId: string, bookingId: string): Promise<CoordinatorBookingDto | null> {
  if (!z.uuid().safeParse(bookingId).success) return null;
  const [found] = await coordinatorRows(eq(booking.id, bookingId));
  if (!found) return null;
  await getDb().insert(accessLog).values({ actorId, action: "booking_viewed", bookingId });
  return found;
}

/** Never selects the topic or the private answers, so they cannot reach the coordinator. */
async function coordinatorRows(which: SQL | undefined): Promise<CoordinatorBookingDto[]> {
  const rows = await getDb()
    .select({
      id: booking.id, reference: booking.reference, status: booking.status, format: slot.format, audioOnly: booking.audioOnly,
      startsAt: slot.startsAt, endsAt: slot.endsAt, therapistId: therapist.id, therapistName: therapist.name,
      patientName: patientProfile.fullName, patientEmail: user.email, patientPhone: patientProfile.phone,
      amountPaise: payment.amountPaise, paymentStatus: payment.status,
      intakeAt: intake.submittedAt, meetingUrl: booking.meetingUrl, hold: booking.holdExpiresAt,
    })
    .from(booking)
    .innerJoin(slot, eq(slot.id, booking.slotId))
    .innerJoin(therapist, eq(therapist.id, slot.therapistId))
    .innerJoin(user, eq(user.id, booking.patientId))
    .innerJoin(patientProfile, eq(patientProfile.userId, booking.patientId))
    .leftJoin(payment, eq(payment.bookingId, booking.id))
    .leftJoin(intake, eq(intake.bookingId, booking.id))
    .where(which).orderBy(asc(slot.startsAt));
  return rows.map(({ amountPaise, paymentStatus, intakeAt, startsAt, endsAt, hold, ...rest }) => ({
    ...rest, therapistName: tidyName(rest.therapistName), patientName: tidyName(rest.patientName),
    status: rest.status === "held" && hold! < new Date() ? "expired" : rest.status, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(),
    payment: amountPaise === null || paymentStatus === null ? null : { amountPaise, status: paymentStatus },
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
  return {
    ...toSession(row),
    topicLabel: row.topicLabel,
    patientCity: row.b.patientCity,
    earlier: { count: earlier.count, last: earlier.last && new Date(earlier.last).toISOString() },
    intake: i && {
      whatBringsYou: i.whatBringsYou, goals: i.goals, previousSupport: i.previousSupport,
      emergencyContactName: i.emergencyContactName, emergencyContactPhone: i.emergencyContactPhone,
      submittedAt: i.submittedAt.toISOString(),
    },
  };
}
