import "server-only";
import { tidyLanguages, tidyLines, tidyList, tidyName, tidyTitle } from "@/lib/tidy";
import { and, asc, eq, exists, gt, inArray, isNotNull, isNull, ne, not, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { getDb, type Db, type Tx } from "@/db";
import {
  booking, session, slot, therapist, therapistEvent, therapistPhoto, therapistTopic, topic, user,
} from "@/db/schema";
import type { StaffTherapistDto, TherapistDto, TherapistInput, TopicDto } from "@/lib/contracts";
import { isSiteIndexable } from "@/lib/env";
import { onlineEnabled } from "./env";
import { AppError, parse } from "./errors";
import { freshSlug } from "./slugs";

const real = alias(therapist, "real_therapist");

/**
 * The one rule for who patients can see and book. Test profiles step aside as soon as a real therapist
 * is on the website, so nobody can book a made-up person beside a real one. Once search engines may show
 * the site, they never appear at all.
 */
export function isBookable(db: Db | Tx) {
  return and(
    eq(therapist.published, true),
    isSiteIndexable() ? eq(therapist.isDemo, false) : or(
      eq(therapist.isDemo, false),
      not(exists(db.select({ one: sql`1` }).from(real).where(and(eq(real.published, true), eq(real.isDemo, false))))),
    ),
  );
}

type Row = typeof therapist.$inferSelect;

export function toTherapist(t: Row, links: { therapistId: string; slug: string }[]): TherapistDto {
  return {
    id: t.id, slug: t.slug, name: tidyName(t.name), title: tidyTitle(t.title), qualifications: tidyList(t.qualifications),
    registration: t.registration, bio: t.bio, languages: tidyLanguages(t.languages), photoUrl: t.photoUrl,
    topicSlugs: links.filter((l) => l.therapistId === t.id).map((l) => l.slug),
    sessionMinutes: t.sessionMinutes, feeClinicPaise: t.feeClinicPaise, feeOnlinePaise: t.feeOnlinePaise,
    isDemo: t.isDemo,
  };
}

/** The topics people can choose now, in the clinic's own order. */
export async function shownTopics(db: Db | Tx = getDb()): Promise<TopicDto[]> {
  return db.select({ slug: topic.slug, label: topic.label }).from(topic).where(eq(topic.hidden, false)).orderBy(asc(topic.displayOrder));
}

/** Which therapist helps with which topic. A topic that the clinic hides counts nowhere. */
export async function topicLinks(db: Db | Tx = getDb(), therapistId?: string) {
  return db.select({ therapistId: therapistTopic.therapistId, slug: topic.slug })
    .from(therapistTopic).innerJoin(topic, eq(topic.id, therapistTopic.topicId))
    .where(and(eq(topic.hidden, false), therapistId ? eq(therapistTopic.therapistId, therapistId) : undefined));
}

/** The therapists on the public pages: the same ones that patients can book. */
export async function publicTherapists(): Promise<{ topics: TopicDto[]; therapists: TherapistDto[] }> {
  const db = getDb();
  const [topics, people, links] = await Promise.all([
    shownTopics(db),
    db.select().from(therapist).where(isBookable(db))
      .orderBy(asc(therapist.displayOrder), asc(therapist.name)),
    topicLinks(db),
  ]);
  return { topics, therapists: people.map((t) => toTherapist(t, links)) };
}

/** Everyone, also those not on the website. Never says what a patient chose or wrote. */
export async function staffTherapists(): Promise<{ topics: TopicDto[]; therapists: StaffTherapistDto[]; onlineEnabled: boolean }> {
  const db = getDb();
  const [topics, people, links, upcoming, timed] = await Promise.all([
    shownTopics(db),
    db.select({ t: therapist, loginEmail: user.email, bookable: sql<boolean>`${isBookable(db)}` })
      .from(therapist).leftJoin(user, eq(user.id, therapist.userId))
      .orderBy(asc(therapist.displayOrder), asc(therapist.name)),
    topicLinks(db),
    db.select({ therapistId: slot.therapistId, count: sql<number>`count(*)::int` })
      .from(booking).innerJoin(slot, eq(slot.id, booking.slotId))
      .where(and(eq(booking.status, "confirmed"), gt(slot.startsAt, sql`now()`)))
      .groupBy(slot.therapistId),
    db.selectDistinct({ therapistId: slot.therapistId }).from(slot).where(and(isNull(slot.removedAt), gt(slot.startsAt, sql`now()`))),
  ]);
  return {
    topics,
    onlineEnabled: onlineEnabled(),
    therapists: people.map(({ t, loginEmail, bookable }) => ({
      ...toTherapist(t, links), published: t.published, bookable, loginEmail,
      upcomingSessions: upcoming.find((u) => u.therapistId === t.id)?.count ?? 0,
      hasTimes: timed.some((s) => s.therapistId === t.id),
    })),
  };
}

const MAX_PHOTO_BYTES = 400_000;
/** A real JPEG starts with these bytes, which always look like this in base64. */
const JPEG_START = "/9j/";

const text = (most: number, empty: string, tidy: (typed: string) => string) =>
  z.string().transform(tidy).pipe(z.string().min(1, empty).max(most, `Use up to ${most} letters.`));
const fee = z.number("Type the fee in rupees.").int("Type the fee in whole rupees.")
  .min(100, "The fee must be at least ₹1.").max(10_000_000, "The fee can be up to ₹1,00,000.").nullable();

export const profileShape = {
  name: text(80, "Type the therapist’s name.", tidyName),
  title: text(80, "Type a job title.", tidyTitle),
  qualifications: text(200, "Type the qualifications.", tidyList),
  registration: z.string().trim().max(80, "Use up to 80 letters."),
  bio: text(1500, "Write a few lines about the therapist.", tidyLines),
  languages: z.array(z.string().max(200)).max(40).transform(tidyLanguages).pipe(
    z.array(z.string().max(30, "One of these is too long. Add one language at a time."))
      .min(1, "Choose at least one language.").max(12, "Choose up to 12 languages."),
  ),
  topicSlugs: z.array(z.string().max(60)).min(1, "Choose at least one topic."),
  sessionMinutes: z.number("Type the session length in minutes.").int("Type whole minutes.")
    .min(15, "Use 15 to 180 minutes.").max(180, "Use 15 to 180 minutes."),
  feeClinicPaise: fee,
  feeOnlinePaise: fee,
  photo: z.string()
    .max(Math.ceil(MAX_PHOTO_BYTES / 3) * 4, "This photo is too large.")
    .refine((value) => value.startsWith(JPEG_START) && z.base64().safeParse(value).success, "This photo could not be read.")
    .nullable().optional(),
};

export const therapistSchema = z.object(profileShape).refine((v) => v.feeClinicPaise !== null || v.feeOnlinePaise !== null, {
  path: ["feeClinicPaise"], message: "Type a fee for the clinic, online or both.",
});

async function freeSlug(tx: Tx, name: string) {
  return freshSlug(name, (await tx.select({ slug: therapist.slug }).from(therapist)).map((r) => r.slug), "therapist");
}

/** A hidden topic stays with the therapist, so it is there again when the clinic shows it again. */
async function setTopics(tx: Tx, therapistId: string, slugs: string[]) {
  const chosen = await tx.select({ id: topic.id }).from(topic).where(and(inArray(topic.slug, slugs), eq(topic.hidden, false)));
  if (chosen.length !== new Set(slugs).size) throw new AppError("INVALID_INPUT", { topicSlugs: "Please choose the topics again." });
  await tx.delete(therapistTopic).where(and(
    eq(therapistTopic.therapistId, therapistId), inArray(therapistTopic.topicId, tx.select({ id: topic.id }).from(topic).where(eq(topic.hidden, false))),
  ));
  await tx.insert(therapistTopic).values(chosen.map((c) => ({ therapistId, topicId: c.id })));
}

/** The address changes with each new picture, so nobody sees an old one. */
async function setPhoto(tx: Tx, therapistId: string, photo: string | null) {
  if (photo === null) {
    await tx.delete(therapistPhoto).where(eq(therapistPhoto.therapistId, therapistId));
    await tx.update(therapist).set({ photoUrl: null }).where(eq(therapist.id, therapistId));
    return;
  }
  await tx.insert(therapistPhoto).values({ therapistId, jpegBase64: photo })
    .onConflictDoUpdate({ target: therapistPhoto.therapistId, set: { jpegBase64: photo } });
  await tx.update(therapist).set({ photoUrl: `/therapist-photos/${therapistId}?v=${Date.now().toString(36)}` })
    .where(eq(therapist.id, therapistId));
}

const record = (tx: Tx, therapistId: string, actorId: string, kind: typeof therapistEvent.$inferInsert.kind) =>
  tx.insert(therapistEvent).values({ therapistId, actorId, kind });

/** Locks the profile, so two people changing it at once cannot mix their changes. */
async function locked(tx: Tx, id: string) {
  const [row] = await tx.select().from(therapist).where(eq(therapist.id, id)).for("update");
  if (!row) throw new AppError("NOT_FOUND");
  return row;
}

/** New therapists start off the website, until the admin shows them. */
export async function insertTherapist(tx: Tx, actorId: string, input: TherapistInput, isDemo: boolean, how: "added" | "approved") {
  const { photo, topicSlugs, registration, ...data } = parse(therapistSchema, input);
  const [{ last }] = await tx.select({ last: sql<number>`coalesce(max(${therapist.displayOrder}), 0)::int` }).from(therapist);
  const [row] = await tx.insert(therapist).values({
    ...data, registration: registration || null, isDemo, published: false,
    slug: await freeSlug(tx, data.name), displayOrder: last + 1,
  }).returning({ id: therapist.id });
  await setTopics(tx, row.id, topicSlugs);
  if (photo) await setPhoto(tx, row.id, photo);
  await record(tx, row.id, actorId, how);
  return { id: row.id };
}

export async function addTherapist(actorId: string, input: TherapistInput, isDemo: boolean) {
  return getDb().transaction((tx) => insertTherapist(tx, actorId, input, isDemo, "added"));
}

/** Writes a whole profile. The web address never changes, also when the name does. */
export async function applyProfile(tx: Tx, actorId: string, id: string, input: TherapistInput, how: "changed" | "edit_approved") {
  const { photo, topicSlugs, registration, ...data } = parse(therapistSchema, input);
  await locked(tx, id);
  await tx.update(therapist).set({ ...data, registration: registration || null }).where(eq(therapist.id, id));
  await setTopics(tx, id, topicSlugs);
  if (photo !== undefined) await setPhoto(tx, id, photo);
  await record(tx, id, actorId, how);
  return { id };
}

export async function changeTherapist(actorId: string, id: string, input: TherapistInput) {
  return getDb().transaction((tx) => applyProfile(tx, actorId, id, input, "changed"));
}

/** Hiding stops new bookings. Sessions that are already booked stay as they are. */
export async function setShown(tx: Tx, actorId: string, id: string, shown: boolean) {
  const row = await locked(tx, id);
  if (row.published !== shown) {
    await tx.update(therapist).set({ published: shown }).where(eq(therapist.id, id));
    await record(tx, id, actorId, shown ? "shown" : "hidden");
  }
  return { shown };
}

export async function showTherapist(actorId: string, id: string, shown: boolean) {
  return getDb().transaction((tx) => setShown(tx, actorId, id, shown));
}

/** Turns a test profile into a real one, or back. Whether it is on the website stays as it is. */
export async function setTest(actorId: string, id: string, isDemo: boolean) {
  return getDb().transaction(async (tx) => {
    const row = await locked(tx, id);
    if (row.isDemo !== isDemo) {
      await tx.update(therapist).set({ isDemo }).where(eq(therapist.id, id));
      await record(tx, id, actorId, isDemo ? "made_test" : "made_real");
    }
    return { isDemo };
  });
}

export const loginEmail = z.string().trim().toLowerCase().pipe(z.email("Type a full email address, like name@example.com."));

/** Whoever loses a login is logged out at once, everywhere. An admin stays one, and loses only the therapist area. */
async function endLogin(tx: Tx, userId: string) {
  const [ended] = await tx.update(user).set({ role: "patient", updatedAt: sql`now()` })
    .where(and(eq(user.id, userId), eq(user.role, "clinician"))).returning({ id: user.id });
  if (ended) await tx.delete(session).where(eq(session.userId, userId));
}

/** Lets this email open the therapist's schedule. An earlier email stops working. */
export async function linkLogin(tx: Tx, actorId: string, id: string, rawEmail: string) {
  const { email } = parse(z.object({ email: loginEmail }), { email: rawEmail });
  const refuse = (message: string) => new AppError("INVALID_INPUT", { email: message });
  const row = await locked(tx, id);
  await tx.insert(user).values({ id: crypto.randomUUID(), email, name: "", emailVerified: true })
    .onConflictDoNothing({ target: user.email });
  const [person] = await tx.select().from(user).where(eq(user.email, email)).for("update");
  if (person.id === row.userId) return { email };
  const [other] = await tx.select({ name: therapist.name }).from(therapist)
    .where(and(eq(therapist.userId, person.id), ne(therapist.id, id)));
  if (other) throw refuse(`This email is already the login of ${tidyName(other.name)}.`);
  if (person.role === "patient") {
    const [own] = await tx.select({ id: booking.id }).from(booking).where(eq(booking.patientId, person.id)).limit(1);
    if (own) throw refuse("This email has bookings as a patient. Use another email, such as a work email.");
  }
  if (row.userId) {
    await tx.update(therapist).set({ userId: null }).where(eq(therapist.id, id));
    await endLogin(tx, row.userId);
  }
  // An admin who is also a therapist keeps the admin login, and gets both areas.
  if (person.role !== "coordinator") {
    await tx.update(user).set({ role: "clinician", updatedAt: sql`now()` }).where(eq(user.id, person.id));
  }
  await tx.update(therapist).set({ userId: person.id }).where(eq(therapist.id, id));
  await record(tx, id, actorId, "login_set");
  return { email };
}

export async function setTherapistLogin(actorId: string, id: string, rawEmail: string) {
  return getDb().transaction((tx) => linkLogin(tx, actorId, id, rawEmail));
}

export async function removeTherapistLogin(actorId: string, id: string) {
  return getDb().transaction(async (tx) => {
    const row = await locked(tx, id);
    if (row.userId) {
      await tx.update(therapist).set({ userId: null }).where(eq(therapist.id, id));
      await endLogin(tx, row.userId);
      await record(tx, id, actorId, "login_removed");
    }
    return { removed: true as const };
  });
}

/** The profile that belongs to a therapist's own login. */
export async function ownTherapist(userId: string) {
  const [own] = await getDb().select().from(therapist).where(eq(therapist.userId, userId));
  if (!own) throw new AppError("NOT_ALLOWED");
  return own;
}

/** A photo, if the profile is on the website or a staff member asks. */
export async function therapistJpeg(id: string, forStaff: boolean): Promise<Buffer | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const [row] = await getDb().select({ jpeg: therapistPhoto.jpegBase64 }).from(therapistPhoto)
    .innerJoin(therapist, eq(therapist.id, therapistPhoto.therapistId))
    .where(and(eq(therapistPhoto.therapistId, id), isNotNull(therapist.photoUrl), forStaff ? undefined : eq(therapist.published, true)));
  return row ? Buffer.from(row.jpeg, "base64") : null;
}
