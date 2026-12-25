import "server-only";
import { desc, eq, lt } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb, type Tx } from "@/db";
import {
  accessLog, activity, booking, bookingEvent, patientProfile, slot, therapist, therapistEvent, user,
} from "@/db/schema";
import type { ActivityDto } from "@/lib/contracts";
import { dayMonth } from "@/lib/dates";
import { tidyName } from "@/lib/tidy";

type About = Partial<Pick<typeof activity.$inferInsert, "detail" | "therapistId" | "bookingId" | "patientId">>;

/** Remembers who changed something that no other table remembers. `detail` never says anything about someone's health. */
export async function note(tx: Tx, actorId: string, kind: string, about: About = {}) {
  await tx.insert(activity).values({ actorId, kind, ...about });
}

const own = alias(therapist, "actor_therapist");

const person = {
  actorId: user.id, actorName: user.name, actorEmail: user.email, actorRole: user.role, ownName: own.name,
};
type Person = { [K in keyof typeof person]: string | null };

/** A therapist by name, other staff by email, and a patient only as "Patient". */
export function whoIs(p: Person, patientId?: string | null): string | null {
  if (!p.actorId) return null;
  if (p.actorRole === "patient" || p.actorId === patientId) return "The patient";
  if (p.actorRole === "clinician" && p.ownName) return tidyName(p.ownName);
  return p.actorEmail;
}

export type ActivityArea = ActivityDto["area"];
const AREA_OF = (kind: string): ActivityArea =>
  kind.startsWith("time") ? "times" : kind.startsWith("patient") ? "patient"
    : kind.startsWith("money") || kind.startsWith("clinic_payment") ? "money"
      : kind.startsWith("form_") ? "therapist" : "settings";

const bookingLink = (id: string | null) => (id ? `/coordinator/bookings/${id}` : null);
const therapistLink = (id: string | null) => (id ? `/coordinator/therapists/${id}` : null);
const patientLink = (id: string | null) => (id ? `/coordinator/patients/${id}` : null);

const fromSlot = alias(slot, "from_slot");
const toSlot = alias(slot, "to_slot");

async function bookingChanges(before: Date, most: number): Promise<ActivityDto[]> {
  const rows = await getDb().select({
    id: bookingEvent.id, at: bookingEvent.createdAt, kind: bookingEvent.kind, bookingId: booking.id, reference: booking.reference,
    patientId: booking.patientId, from: fromSlot.startsAt, to: toSlot.startsAt, ...person,
  }).from(bookingEvent).innerJoin(booking, eq(booking.id, bookingEvent.bookingId))
    .leftJoin(user, eq(user.id, bookingEvent.actorId)).leftJoin(own, eq(own.userId, user.id))
    .leftJoin(fromSlot, eq(fromSlot.id, bookingEvent.fromSlotId)).leftJoin(toSlot, eq(toSlot.id, bookingEvent.toSlotId))
    .where(lt(bookingEvent.createdAt, before)).orderBy(desc(bookingEvent.createdAt)).limit(most);
  return rows.map((r) => ({
    id: r.id, at: r.at.toISOString(), kind: r.kind, who: whoIs(r, r.patientId), detail: null, area: "booking",
    link: bookingLink(r.bookingId), subject: r.reference, from: r.from?.toISOString() ?? null, to: r.to?.toISOString() ?? null,
  }));
}

async function therapistChanges(before: Date, most: number): Promise<ActivityDto[]> {
  const rows = await getDb().select({
    id: therapistEvent.id, at: therapistEvent.createdAt, kind: therapistEvent.kind, therapistId: therapist.id, name: therapist.name, ...person,
  }).from(therapistEvent).innerJoin(therapist, eq(therapist.id, therapistEvent.therapistId))
    .leftJoin(user, eq(user.id, therapistEvent.actorId)).leftJoin(own, eq(own.userId, user.id))
    .where(lt(therapistEvent.createdAt, before)).orderBy(desc(therapistEvent.createdAt)).limit(most);
  return rows.map((r) => ({
    id: r.id, at: r.at.toISOString(), kind: `therapist_${r.kind}`, who: whoIs(r), detail: null, area: "therapist",
    link: therapistLink(r.therapistId), subject: tidyName(r.name), from: null, to: null,
  }));
}

async function otherChanges(before: Date, most: number): Promise<ActivityDto[]> {
  const rows = await getDb().select({
    id: activity.id, at: activity.createdAt, kind: activity.kind, detail: activity.detail, bookingId: activity.bookingId,
    reference: booking.reference, therapistId: activity.therapistId, therapistName: therapist.name,
    patientId: activity.patientId, patientName: patientProfile.fullName, ...person,
  }).from(activity).leftJoin(user, eq(user.id, activity.actorId)).leftJoin(own, eq(own.userId, user.id))
    .leftJoin(booking, eq(booking.id, activity.bookingId)).leftJoin(therapist, eq(therapist.id, activity.therapistId))
    .leftJoin(patientProfile, eq(patientProfile.userId, activity.patientId))
    .where(lt(activity.createdAt, before)).orderBy(desc(activity.createdAt)).limit(most);
  return rows.map((r) => ({
    id: r.id, at: r.at.toISOString(), kind: r.kind, who: whoIs(r), detail: r.detail, area: AREA_OF(r.kind),
    link: bookingLink(r.bookingId) ?? patientLink(r.patientId) ?? therapistLink(r.therapistId),
    subject: r.reference ?? (r.patientName && tidyName(r.patientName)) ?? (r.therapistName && tidyName(r.therapistName)), from: null, to: null,
  }));
}

async function looks(before: Date, most: number): Promise<ActivityDto[]> {
  const rows = await getDb().select({
    id: accessLog.id, at: accessLog.createdAt, kind: accessLog.action, bookingId: accessLog.bookingId, reference: booking.reference,
    patientId: accessLog.patientId, patientName: patientProfile.fullName, rangeFrom: accessLog.rangeFrom, rangeTo: accessLog.rangeTo, ...person,
  }).from(accessLog).leftJoin(user, eq(user.id, accessLog.actorId)).leftJoin(own, eq(own.userId, user.id))
    .leftJoin(booking, eq(booking.id, accessLog.bookingId)).leftJoin(patientProfile, eq(patientProfile.userId, accessLog.patientId))
    .where(lt(accessLog.createdAt, before)).orderBy(desc(accessLog.createdAt)).limit(most);
  return rows.map((r) => ({
    id: r.id, at: r.at.toISOString(), kind: r.kind, who: whoIs(r),
    detail: r.rangeFrom && r.rangeTo ? (r.rangeFrom === r.rangeTo ? dayMonth(r.rangeFrom) : `${dayMonth(r.rangeFrom)} to ${dayMonth(r.rangeTo)}`) : null,
    area: "looked", link: bookingLink(r.bookingId) ?? patientLink(r.patientId),
    subject: r.reference ?? (r.patientName && tidyName(r.patientName)), from: null, to: null,
  }));
}

const PAGE = 60;

/** The newest changes first. Who only looked at a booking is a list of its own, because there is much more of it. */
export async function activityList(show: "changes" | "looked", before?: string): Promise<{ items: ActivityDto[]; older: string | null }> {
  const end = before && !Number.isNaN(Date.parse(before)) ? new Date(before) : new Date(Date.now() + 60_000);
  const sources = show === "looked" ? [looks] : [bookingChanges, therapistChanges, otherChanges];
  const found = (await Promise.all(sources.map((source) => source(end, PAGE + 1)))).flat()
    .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
  const items = found.slice(0, PAGE);
  return { items, older: found.length > PAGE ? items[items.length - 1].at : null };
}

/** What happened to one booking, oldest first. */
export async function bookingHistory(bookingId: string, patientId: string) {
  const rows = await getDb().select({
    kind: bookingEvent.kind, at: bookingEvent.createdAt, from: fromSlot.startsAt, to: toSlot.startsAt, ...person,
  }).from(bookingEvent)
    .leftJoin(user, eq(user.id, bookingEvent.actorId)).leftJoin(own, eq(own.userId, user.id))
    .leftJoin(fromSlot, eq(fromSlot.id, bookingEvent.fromSlotId)).leftJoin(toSlot, eq(toSlot.id, bookingEvent.toSlotId))
    .where(eq(bookingEvent.bookingId, bookingId));
  const extra = await getDb().select({ kind: activity.kind, at: activity.createdAt, ...person }).from(activity)
    .leftJoin(user, eq(user.id, activity.actorId)).leftJoin(own, eq(own.userId, user.id))
    .where(eq(activity.bookingId, bookingId));
  return [
    ...rows.map((r) => ({ kind: r.kind, at: r.at.toISOString(), who: whoIs(r, patientId), from: r.from?.toISOString() ?? null, to: r.to?.toISOString() ?? null })),
    ...extra.map((r) => ({ kind: r.kind, at: r.at.toISOString(), who: whoIs(r, patientId), from: null, to: null })),
  ].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
}
