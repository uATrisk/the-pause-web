import "server-only";
import { asc, eq, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, type Db, type Tx } from "@/db";
import { booking, bookingTopic, clinicSetting, therapistTopic, topic } from "@/db/schema";
import { clinicOf, FIRST_FACTS, hoursInWords } from "@/lib/clinic";
import { NOT_SURE, type ClinicDto, type ClinicFacts, type StaffTopicDto } from "@/lib/contracts";
import { tidyLines, tidyList } from "@/lib/tidy";
import { note } from "./activity";
import { AppError, parse, pgCode } from "./errors";
import { indianPhone } from "./inputs";
import { freshSlug } from "./slugs";

/** The clinic's address, hours and rules: what the admin saved, and the fixed facts for the rest. */
export async function clinicFacts(db: Db | Tx = getDb()): Promise<ClinicDto> {
  const [row] = await db.select({ facts: clinicSetting.facts }).from(clinicSetting).where(eq(clinicSetting.id, 1));
  return clinicOf(row?.facts);
}

const words = (most: number, empty: string) =>
  z.string().transform(tidyList).pipe(z.string().min(1, empty).max(most, `Use up to ${most} letters.`));
const lines = (most: number) => z.string().transform(tidyLines).pipe(z.string().max(most, `Use up to ${most} letters.`));

/** Google's own map addresses only, so this link can never lead somewhere else. */
const MAPS = /^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|maps\.google\.(com|co\.in)|(www\.)?google\.(com|co\.in)\/maps)([/?]|$)/;

const SECTIONS = {
  contact: z.object({
    street: words(160, "Type the street and building."),
    city: words(60, "Type the city."),
    state: words(60, "Type the state."),
    postcode: z.string().transform((v) => v.replace(/\s/g, "")).pipe(z.string().regex(/^[1-9]\d{5}$/, "Type a 6-digit PIN code.")),
    mapsLink: z.string().trim().max(500, "This link is too long.").regex(MAPS, "Paste a link from Google Maps. It starts with https://"),
    phone: indianPhone,
  }),
  hours: z.object({ hours: lines(200), paymentMethods: lines(200) }),
  rule: z.object({
    changeHours: z.number("Choose how many hours.").int("Use whole hours.").min(0, "Use 0 or more.").max(168, "Use up to 168 hours, which is 7 days."),
    maxMoves: z.number("Choose how many times.").int("Use a whole number.").min(0, "Use 0 or more.").max(10, "Use up to 10."),
  }),
  words: z.object({ ownWords: z.boolean() }),
} as const;
export type ClinicSection = keyof typeof SECTIONS;

const LABELS: Record<keyof ClinicFacts, string> = {
  street: "address", city: "address", state: "address", postcode: "address", mapsLink: "map link", phone: "phone number",
  hours: "opening hours", paymentMethods: "ways to pay", changeHours: "cancel rule", maxMoves: "moves", ownWords: "own words",
};

export async function saveClinic(actorId: string, section: ClinicSection, input: unknown): Promise<ClinicDto> {
  const data: Partial<ClinicFacts> = parse(SECTIONS[section], input);
  return getDb().transaction(async (tx) => {
    await tx.insert(clinicSetting).values({ id: 1, facts: {} }).onConflictDoNothing();
    const [row] = await tx.select().from(clinicSetting).where(eq(clinicSetting.id, 1)).for("update");
    const before = { ...FIRST_FACTS, ...row.facts };
    const facts = { ...row.facts, ...data };
    const changed = (Object.keys(data) as (keyof ClinicFacts)[]).filter((name) => data[name] !== before[name]);
    await tx.update(clinicSetting).set({ facts, updatedBy: actorId, updatedAt: sql`now()` }).where(eq(clinicSetting.id, 1));
    if (changed.length > 0) {
      const said = changed.map((name) => {
        if (name === "changeHours") return `cancel rule from ${hoursInWords(before.changeHours)} to ${hoursInWords(data.changeHours!)}`;
        if (name === "maxMoves") return `moves from ${before.maxMoves} to ${data.maxMoves}`;
        if (name === "ownWords") return data.ownWords ? "patients can write in their own words" : "patients can no longer write in their own words";
        return LABELS[name];
      });
      await note(tx, actorId, "settings_changed", { detail: [...new Set(said)].join(", ") });
    }
    return clinicOf(facts);
  });
}

// ---------- Topics ----------

const isUsed = sql<boolean>`(exists (select 1 from ${booking} b where b.topic_id = ${topic.id}) or exists (select 1 from ${bookingTopic} bt where bt.topic_id = ${topic.id}))`;

export async function staffTopics(): Promise<StaffTopicDto[]> {
  return getDb().select({
    slug: topic.slug, label: topic.label, hidden: topic.hidden, therapists: sql<number>`count(${therapistTopic.therapistId})::int`,
    used: isUsed,
  }).from(topic).leftJoin(therapistTopic, eq(therapistTopic.topicId, topic.id))
    .groupBy(topic.id).orderBy(asc(topic.displayOrder), asc(topic.label));
}

const label = z.object({ label: z.string().transform(tidyList).pipe(z.string().min(2, "Type the topic.").max(60, "Use up to 60 letters.")) });

async function assertNew(tx: Tx, text: string, except = "") {
  const [same] = await tx.select({ slug: topic.slug, hidden: topic.hidden }).from(topic)
    .where(sql`lower(${topic.label}) = lower(${text}) and ${topic.slug} <> ${except}`);
  if (same) throw new AppError("INVALID_INPUT", { label: same.hidden ? "This topic is there already, but hidden." : "This topic is there already." });
}

export async function addTopic(actorId: string, input: { label: string }) {
  const data = parse(label, input);
  try {
    return await getDb().transaction(async (tx) => {
      await assertNew(tx, data.label);
      const all = await tx.select({ slug: topic.slug, order: topic.displayOrder }).from(topic).orderBy(asc(topic.displayOrder));
      // "Something else, or not sure" stays the last one.
      const last = all.find((t) => t.slug === NOT_SURE);
      const place = last ? last.order : (all.at(-1)?.order ?? -1) + 1;
      if (last) await tx.update(topic).set({ displayOrder: last.order + 1 }).where(eq(topic.slug, NOT_SURE));
      const slug = freshSlug(data.label, all.map((t) => t.slug), "topic");
      await tx.insert(topic).values({ slug, label: data.label, displayOrder: place });
      await note(tx, actorId, "topic_added", { detail: data.label });
      return { slug };
    });
  } catch (error) {
    if (pgCode(error) === "23505") throw new AppError("INVALID_INPUT", { label: "This topic is there already." });
    throw error;
  }
}

async function lockedTopic(tx: Tx, slug: string) {
  const [row] = await tx.select().from(topic).where(eq(topic.slug, slug)).for("update");
  if (!row) throw new AppError("NOT_FOUND");
  return row;
}

/** Old bookings show the new words too, so this is for better wording, not for another topic. */
export async function renameTopic(actorId: string, slug: string, input: { label: string }) {
  const data = parse(label, input);
  return getDb().transaction(async (tx) => {
    const row = await lockedTopic(tx, slug);
    if (row.label === data.label) return { label: row.label };
    await assertNew(tx, data.label, slug);
    await tx.update(topic).set({ label: data.label }).where(eq(topic.id, row.id));
    await note(tx, actorId, "topic_renamed", { detail: `${row.label} is now ${data.label}` });
    return { label: data.label };
  });
}

export async function hideTopic(actorId: string, slug: string, hidden: boolean) {
  return getDb().transaction(async (tx) => {
    const row = await lockedTopic(tx, slug);
    if (row.slug === NOT_SURE) throw new AppError("WRONG_STATE", undefined, "This one always stays, so everyone can book.");
    if (row.hidden !== hidden) {
      await tx.update(topic).set({ hidden }).where(eq(topic.id, row.id));
      await note(tx, actorId, hidden ? "topic_hidden" : "topic_shown", { detail: row.label });
    }
    return { hidden };
  });
}

/** For good. Only a topic that was removed first and that no booking says. */
export async function deleteTopic(actorId: string, slug: string) {
  return getDb().transaction(async (tx) => {
    const row = await lockedTopic(tx, slug);
    const [{ used }] = await tx.select({ used: isUsed }).from(topic).where(eq(topic.id, row.id));
    if (!row.hidden || used) throw new AppError("WRONG_STATE", undefined, "Earlier bookings show this topic, so it can’t be deleted.");
    await tx.delete(topic).where(eq(topic.id, row.id));
    await note(tx, actorId, "topic_deleted", { detail: row.label });
    return { deleted: true };
  });
}

/** One place up or down among the ones that are shown. */
export async function moveTopic(actorId: string, slug: string, by: -1 | 1) {
  return getDb().transaction(async (tx) => {
    const every = await tx.select().from(topic).where(ne(topic.slug, NOT_SURE)).orderBy(asc(topic.displayOrder), asc(topic.label)).for("update");
    // The removed ones keep their order behind the others, so one step is always one step on the page.
    const all = every.filter((t) => !t.hidden);
    const from = all.findIndex((t) => t.slug === slug);
    if (from < 0) throw new AppError("NOT_FOUND");
    const to = from + by;
    if (to < 0 || to >= all.length) return { moved: false };
    [all[from], all[to]] = [all[to], all[from]];
    for (const [i, t] of [...all, ...every.filter((t) => t.hidden)].entries()) await tx.update(topic).set({ displayOrder: i }).where(eq(topic.id, t.id));
    await tx.update(topic).set({ displayOrder: every.length }).where(eq(topic.slug, NOT_SURE));
    await note(tx, actorId, "topic_moved", { detail: all[to].label });
    return { moved: true };
  });
}
