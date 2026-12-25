import "server-only";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, type Db, type Tx } from "@/db";
import { therapist, therapistEdit, therapistEvent, topic } from "@/db/schema";
import type { MyProfileDto, MyProfileInput, ProfileDraft, ProfileEditDto, ProfileFields } from "@/lib/contracts";
import { onlineEnabled } from "./env";
import { AppError, parse } from "./errors";
import { applyProfile, isBookable, profileShape, shownTopics, toTherapist, topicLinks } from "./therapists";

type Row = typeof therapistEdit.$inferSelect;

/** Everything a therapist may write themselves. No fees, no session length and no login. */
const FIELDS = ["name", "title", "qualifications", "registration", "bio", "languages", "topicSlugs"] as const satisfies readonly (keyof ProfileFields)[];
const editSchema = z.object({
  ...Object.fromEntries(FIELDS.map((name) => [name, profileShape[name]])) as Pick<typeof profileShape, (typeof FIELDS)[number]>,
  photo: profileShape.photo,
});

async function fieldsOf(db: Db | Tx, t: typeof therapist.$inferSelect): Promise<ProfileFields> {
  const now = toTherapist(t, await topicLinks(db, t.id));
  return {
    name: now.name, title: now.title, qualifications: now.qualifications, registration: now.registration ?? "", bio: now.bio,
    languages: now.languages, topicSlugs: now.topicSlugs,
  };
}

const same = (a: unknown, b: unknown) =>
  Array.isArray(a) && Array.isArray(b) ? a.length === b.length && [...a].sort().join("\n") === [...b].sort().join("\n") : a === b;

const toEdit = (row: Row): ProfileEditDto => ({
  id: row.id, status: row.status as "waiting" | "returned", draft: row.draft ?? {}, photo: row.photo, photoBase64: row.photoBase64,
  note: row.note, sentAt: row.updatedAt.toISOString(),
});

/** The newest one still counts while it waits, or while the therapist has not answered what the admin wrote back. */
async function current(db: Db | Tx, therapistId: string) {
  const [last] = await db.select().from(therapistEdit).where(eq(therapistEdit.therapistId, therapistId)).orderBy(desc(therapistEdit.createdAt)).limit(1);
  return last;
}

/** A therapist's own profile, with what waits for the clinic. */
export async function myProfile(t: typeof therapist.$inferSelect): Promise<MyProfileDto> {
  const db = getDb();
  const [links, topics, last, [open]] = await Promise.all([
    topicLinks(db, t.id), shownTopics(db), current(db, t.id),
    db.select({ yes: sql<boolean>`${isBookable(db)}` }).from(therapist).where(eq(therapist.id, t.id)),
  ]);
  return {
    therapist: toTherapist(t, links), published: t.published, bookable: open.yes, topics, onlineEnabled: onlineEnabled(),
    edit: last && (last.status === "waiting" || last.status === "returned") ? toEdit(last) : null,
    approvedAt: last?.status === "approved" ? last.decidedAt!.toISOString() : null,
  };
}

/** Keeps only what is different from the website, and replaces what was already waiting. */
export async function sendEdit(actorId: string, therapistId: string, input: MyProfileInput) {
  const { photo, ...data } = parse(editSchema, input);
  return getDb().transaction(async (tx) => {
    const [t] = await tx.select().from(therapist).where(eq(therapist.id, therapistId)).for("update");
    if (!t) throw new AppError("NOT_FOUND");
    const now = await fieldsOf(tx, t);
    const draft = Object.fromEntries(FIELDS.filter((name) => !same(data[name], now[name])).map((name) => [name, data[name]])) as ProfileDraft;
    if (draft.topicSlugs) {
      const known = await tx.select({ slug: topic.slug }).from(topic).where(and(inArray(topic.slug, draft.topicSlugs), eq(topic.hidden, false)));
      if (known.length !== new Set(draft.topicSlugs).size) throw new AppError("INVALID_INPUT", { topicSlugs: "Please choose the topics again." });
    }
    const before = await current(tx, therapistId);
    const open = before && (before.status === "waiting" || before.status === "returned") ? before : null;
    // A picture that is already waiting stays, unless they choose another one or take it away.
    const picture = photo === undefined ? { photo: open?.photo ?? "keep" as const, photoBase64: open?.photoBase64 ?? null }
      : photo === null ? { photo: t.photoUrl ? "remove" as const : "keep" as const, photoBase64: null } : { photo: "new" as const, photoBase64: photo };
    if (Object.keys(draft).length === 0 && picture.photo === "keep") {
      if (open) await tx.update(therapistEdit).set({ status: "withdrawn", draft: null, photoBase64: null, note: null, updatedAt: sql`now()` }).where(eq(therapistEdit.id, open.id));
      return { waiting: false };
    }
    const values = { draft, ...picture, note: null, status: "waiting" as const, requestedBy: actorId, updatedAt: sql`now()` };
    if (open) await tx.update(therapistEdit).set(values).where(eq(therapistEdit.id, open.id));
    else await tx.insert(therapistEdit).values({ therapistId, ...values });
    return { waiting: true };
  });
}

/** The therapist changed their mind. The website stays as it is. */
export async function withdrawEdit(therapistId: string) {
  return getDb().transaction(async (tx) => {
    await tx.update(therapistEdit).set({ status: "withdrawn", draft: null, photoBase64: null, note: null, updatedAt: sql`now()` })
      .where(and(eq(therapistEdit.therapistId, therapistId), inArray(therapistEdit.status, ["waiting", "returned"])));
    return { withdrawn: true as const };
  });
}

/** What waits for the admin on one therapist's page. */
export async function waitingEdit(therapistId: string): Promise<ProfileEditDto | null> {
  if (!z.uuid().safeParse(therapistId).success) return null;
  const [row] = await getDb().select().from(therapistEdit).where(and(eq(therapistEdit.therapistId, therapistId), eq(therapistEdit.status, "waiting")));
  return row ? toEdit(row) : null;
}

export async function editsWaiting() {
  return getDb().select({ therapistId: therapist.id, name: therapist.name }).from(therapistEdit)
    .innerJoin(therapist, eq(therapist.id, therapistEdit.therapistId)).where(eq(therapistEdit.status, "waiting")).orderBy(therapistEdit.updatedAt);
}

async function lockedEdit(tx: Tx, id: string, seen: string) {
  const [row] = await tx.select().from(therapistEdit).where(eq(therapistEdit.id, id)).for("update");
  if (!row) throw new AppError("NOT_FOUND");
  if (row.status !== "waiting") throw new AppError("WRONG_STATE", undefined, "Someone has already answered these changes.");
  // The therapist may have sent something else since the admin opened the page.
  if (row.updatedAt.toISOString() !== seen) throw new AppError("WRONG_STATE", undefined, "The therapist has just changed this again. Load the page again to see it.");
  return row;
}

/** Puts the changes on the website. Whatever the therapist did not touch stays as the admin last saved it. */
export async function approveEdit(actorId: string, id: string, seen: string) {
  return getDb().transaction(async (tx) => {
    const row = await lockedEdit(tx, id, seen);
    const [t] = await tx.select().from(therapist).where(eq(therapist.id, row.therapistId)).for("update");
    const now = await fieldsOf(tx, t);
    // A topic that the clinic has taken away in the meantime is simply left out.
    const topics = (await shownTopics(tx)).map((x) => x.slug);
    const draft = row.draft ?? {};
    const wanted = draft.topicSlugs?.filter((slug) => topics.includes(slug));
    await applyProfile(tx, actorId, row.therapistId, {
      ...now, ...draft, topicSlugs: wanted?.length ? wanted : now.topicSlugs,
      sessionMinutes: t.sessionMinutes, feeClinicPaise: t.feeClinicPaise, feeOnlinePaise: t.feeOnlinePaise,
      ...(row.photo === "new" && { photo: row.photoBase64 }), ...(row.photo === "remove" && { photo: null }),
    }, "edit_approved");
    await tx.update(therapistEdit).set({
      status: "approved", decidedBy: actorId, decidedAt: sql`now()`, draft: null, photoBase64: null, updatedAt: sql`now()`,
    }).where(eq(therapistEdit.id, id));
    return { therapistId: row.therapistId };
  });
}

/** Sends it back with a few words. The therapist can change it and send it again. */
export async function returnEdit(actorId: string, id: string, seen: string, rawNote: string) {
  const { note } = parse(z.object({ note: z.string().trim().min(1, "Write what should change.").max(500, "Use up to 500 letters.") }), { note: rawNote });
  return getDb().transaction(async (tx) => {
    const row = await lockedEdit(tx, id, seen);
    await tx.update(therapistEdit).set({ status: "returned", note, decidedBy: actorId, decidedAt: sql`now()`, updatedAt: sql`now()` }).where(eq(therapistEdit.id, id));
    await tx.insert(therapistEvent).values({ therapistId: row.therapistId, actorId, kind: "edit_returned" });
    return { therapistId: row.therapistId };
  });
}
