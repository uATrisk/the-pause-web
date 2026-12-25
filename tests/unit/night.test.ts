import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "@/db";
import {
  accessLog, activity, booking, bookingTopic, bookingWords, patientProfile, payment, slot, therapist, therapistEdit, topic, user,
} from "@/db/schema";
import { suited } from "@/lib/booking/match";
import { calendarEntry, googleCalendarLink } from "@/lib/calendar";
import { changeRule, clinicOf } from "@/lib/clinic";
import type { MyProfileInput, StartBookingInput } from "@/lib/contracts";
import { addDays, indiaToday } from "@/lib/dates";
import { createTestDb } from "./setup-db";

const holder = vi.hoisted(() => ({ db: undefined as unknown }));
vi.mock("@/db", () => ({ getDb: () => holder.db }));

import { activityList } from "@/server/core/activity";
import * as bookings from "@/server/core/bookings";
import * as clinic from "@/server/core/clinic";
import { bookingInvite, sendQueuedEmails } from "@/server/core/email";
import * as money from "@/server/core/money";
import { overview } from "@/server/core/overview";
import * as people from "@/server/core/patients";
import { confirmPayment } from "@/server/core/payments";
import * as edits from "@/server/core/profile-edits";
import * as reads from "@/server/core/reads";
import { ownTherapist, staffTherapists } from "@/server/core/therapists";

let db: Db;
let close: () => Promise<void>;
let docId: string;
let otherId: string;
const HOUR = 3_600_000;
const ann = { id: "ann", email: "ann@example.com" };
const desk = { id: "desk", role: "coordinator" as const };
const today = indiaToday();
const code = (c: string) => expect.objectContaining({ code: c });
const wrong = (field: string) => expect.objectContaining({ code: "INVALID_INPUT", fields: expect.objectContaining({ [field]: expect.any(String) }) });
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]).toString("base64");
const TOPICS = ["worry", "sleep", "burnout", "grief"];

beforeAll(async () => {
  ({ db, close } = await createTestDb());
  holder.db = db;
});
afterAll(() => close());

beforeEach(async () => {
  vi.unstubAllEnvs();
  vi.stubEnv("PAYMENTS_MODE", "mock");
  vi.stubEnv("ONLINE_BOOKING_ENABLED", "true");
  vi.stubEnv("RESEND_API_KEY", "");
  vi.spyOn(console, "info").mockImplementation(() => undefined);
  await db.execute(sql`truncate "user", therapist, topic, usage_counter, clinic_setting, activity cascade`);
  await db.insert(user).values([
    { ...ann, name: "" }, { id: "ben", email: "ben@example.com", name: "" },
    { id: "desk", email: "desk@example.com", name: "", role: "coordinator" },
    { id: "doc", email: "doc@example.com", name: "", role: "clinician" },
  ]);
  const base = {
    title: "Counsellor", qualifications: "Example degree", bio: "Example text.", languages: ["English"], sessionMinutes: 50,
    feeClinicPaise: 11_100, feeOnlinePaise: 10_100, isDemo: true, published: true,
  };
  const made = await db.insert(therapist).values([
    { ...base, slug: "doc", name: "Doc", userId: "doc", displayOrder: 1 }, { ...base, slug: "other", name: "Other", displayOrder: 2 },
  ]).returning();
  [docId, otherId] = made.map((t) => t.id);
  const topics = await db.insert(topic).values([...TOPICS, "not-sure"].map((slug, displayOrder) => ({
    slug, label: slug === "not-sure" ? "Something else, or not sure" : slug[0].toUpperCase() + slug.slice(1), displayOrder,
  }))).returning();
  const link = (therapistId: string, slugs: string[]) => db.execute(
    sql`insert into therapist_topic select ${therapistId}::uuid, id from topic where slug in ${slugs}`,
  );
  await link(docId, ["worry"]);
  await link(otherId, ["worry", "sleep"]);
  expect(topics).toHaveLength(5);
});

async function addSlot(hoursAhead: number, therapistId = docId, format: "clinic" | "online" = "clinic") {
  const startsAt = new Date(Date.now() + hoursAhead * HOUR);
  const endsAt = new Date(startsAt.getTime() + 50 * 60_000);
  return (await db.insert(slot).values({ therapistId, format, startsAt, endsAt, blockedUntil: endsAt }).returning())[0].id;
}
const start = (slotId: string, extra: Partial<StartBookingInput> = {}, patient = ann) => bookings.startBooking(patient, {
  slotId, topicSlugs: ["worry"], fullName: "Test Person", phone: "98765 43210", isAdult: true, isInIndia: true, feePaise: 11_100,
  consents: { privacy: true, treatment: true, telehealth: true }, ...extra,
});
async function paid(slotId: string, extra: Partial<StartBookingInput> = {}, patient = ann) {
  const c = await start(slotId, extra, patient);
  await confirmPayment(patient.id, { bookingId: c.bookingId, orderId: c.orderId, paymentId: c.orderId.replace("mock_order_", "mock_pay_"), signature: "mock" });
  return c.bookingId;
}
const atClinic = async (slotId: string, email = "cara@example.com") =>
  (await bookings.bookForPatient("desk", { slotId, fullName: "Cara Caller", phone: "98765 43210", email, agreed: true })).bookingId;
const past = async (bookingId: string, hours = 48) => {
  const [b] = await db.select().from(booking).where(eq(booking.id, bookingId));
  const startsAt = new Date(Date.now() - hours * HOUR);
  await db.update(slot).set({ startsAt, endsAt: new Date(startsAt.getTime() + 3_000_000), blockedUntil: new Date(startsAt.getTime() + 3_000_000) }).where(eq(slot.id, b.slotId));
};

describe("the database update", () => {
  it("only adds things, and keeps every old booking with its topic", async () => {
    const files = readdirSync("drizzle").filter((f) => f.endsWith(".sql")).sort();
    const update = files.find((f) => f.startsWith("0004"))!;
    const text = readFileSync(`drizzle/${update}`, "utf8");
    expect(text).not.toMatch(/^\s*(drop|delete|truncate|update)\b|\b(drop (table|column|constraint)|rename (to|column)|alter column|set not null)\b/im);

    const old = await PGlite.create({ extensions: { btree_gist } });
    await old.exec(files.filter((f) => f < update).map((f) => readFileSync(`drizzle/${f}`, "utf8")).join("\n"));
    // As the live website wrote it before this update: one topic, a city, answers, a payment and a therapist with a login.
    await old.exec(`
      insert into "user" (id, name, email, role) values ('p1', '', 'p1@example.com', 'patient'), ('t1', '', 't1@example.com', 'clinician'), ('a1', '', 'a1@example.com', 'coordinator');
      insert into therapist (id, slug, user_id, name, title, qualifications, bio, languages, session_minutes, fee_clinic_paise, published)
        values ('00000000-0000-4000-8000-000000000001', 'old', 't1', 'Old Therapist', 'x', 'x', 'x', '{English}', 50, 150000, true);
      insert into topic (id, slug, label) values ('00000000-0000-4000-8000-000000000002', 'burnout', 'Burnout');
      insert into therapist_topic values ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002');
      insert into therapist_event (therapist_id, kind, actor_id) values ('00000000-0000-4000-8000-000000000001', 'added', 'a1');
      insert into slot (id, therapist_id, format, starts_at, ends_at, blocked_until)
        values ('00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', 'clinic', now(), now() + interval '50 minutes', now() + interval '65 minutes');
      insert into patient_profile (user_id, full_name, phone) values ('p1', 'Old Patient', '+919800000001');
      insert into booking (id, reference, patient_id, slot_id, topic_id, status, patient_city)
        values ('00000000-0000-4000-8000-000000000004', 'TP-OLD', 'p1', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000002', 'confirmed', 'Pune');
      insert into payment (booking_id, provider, amount_paise, status, paid_at) values ('00000000-0000-4000-8000-000000000004', 'mock', 150000, 'paid', now());
      insert into intake values ('00000000-0000-4000-8000-000000000004', 'words', '', '', 'Name', '+919800000002');
      insert into access_log (actor_id, action) values ('a1', 'bookings_listed');
    `);
    const count = async () => Object.fromEntries(await Promise.all(
      ["user", "therapist", "topic", "therapist_topic", "therapist_event", "slot", "patient_profile", "booking", "payment", "intake", "access_log"]
        .map(async (name) => [name, (await old.query<{ row: unknown }>(`select to_jsonb(t) - 'hidden' - 'patient_id' as row from "${name}" t`)).rows]),
    ));
    const before = await count();
    await old.exec(text);
    expect(await count()).toEqual(before);
    expect((await old.query("select booking_id, topic_id, position from booking_topic")).rows)
      .toEqual([{ booking_id: "00000000-0000-4000-8000-000000000004", topic_id: "00000000-0000-4000-8000-000000000002", position: 0 }]);
    expect((await old.query("select hidden from topic")).rows).toEqual([{ hidden: false }]);
    // The website that is still live while this runs can go on saving bookings.
    await old.exec(`insert into topic (slug, label) values ('x', 'X'); insert into access_log (actor_id, action) values ('a1', 'bookings_listed')`);
    await old.close();
  });

  it("shows the topic of a booking that the old website made during the update", async () => {
    const id = await paid(await addSlot(48));
    await db.delete(bookingTopic).where(eq(bookingTopic.bookingId, id));
    expect((await reads.clinicianSession("doc", id))!.topics).toEqual(["Worry"]);
    expect((await reads.coordinatorBooking("desk", id))!.topics).toEqual(["Worry"]);
  });
});

describe("up to three topics", () => {
  it("puts whoever helps with most of them first, and lets everyone take 'something else'", () => {
    const t = (name: string, ...topicSlugs: string[]) => ({ name, topicSlugs });
    const all = [t("A", "worry"), t("B", "worry", "sleep"), t("C", "grief")];
    const names = (chosen: string[]) => suited(all, chosen).map((x) => x.name).join("");
    expect(names(["worry"])).toBe("AB");
    expect(names(["sleep", "worry"])).toBe("BA");
    expect(names(["grief"])).toBe("C");
    expect(names(["not-sure"])).toBe("ABC");
    expect(names(["not-sure", "sleep"])).toBe("BAC");
  });

  it("keeps their order for the therapist and the admin, and refuses more than three or a topic nobody here helps with", async () => {
    const id = await paid(await addSlot(48), { topicSlugs: ["sleep", "worry", "grief"] });
    expect((await reads.clinicianSession("doc", id))!.topics).toEqual(["Sleep", "Worry", "Grief"]);
    expect((await reads.coordinatorBooking("desk", id))!.topics).toEqual(["Sleep", "Worry", "Grief"]);
    const slotId = await addSlot(60);
    await expect(start(slotId, { topicSlugs: TOPICS })).rejects.toEqual(wrong("topicSlugs"));
    await expect(start(slotId, { topicSlugs: [] })).rejects.toEqual(wrong("topicSlugs"));
    await expect(start(slotId, { topicSlugs: ["sleep"] })).rejects.toEqual(wrong("topicSlugs"));
    await expect(start(slotId, { topicSlugs: ["worry", "made-up"] })).rejects.toEqual(wrong("topicSlugs"));
    expect(await start(slotId, { topicSlugs: ["not-sure"] })).toMatchObject({ amountPaise: 11_100 });
  });

  it("gives the patient's own words to the assigned therapist only", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    const id = await paid(await addSlot(48), { topicSlugs: ["not-sure", "worry"], ownWords: "  OWN-WORDS about it " });
    await sendQueuedEmails();
    expect((await reads.clinicianSession("doc", id))!.ownWords).toBe("OWN-WORDS about it");
    const detail = await reads.coordinatorBooking("desk", id);
    expect(detail).toMatchObject({ ownWords: true, topics: ["Something else, or not sure", "Worry"] });
    const range = { from: addDays(today, -1), to: addDays(today, 10) };
    const seen = [
      detail, await reads.coordinatorBookings("desk", range), await reads.patientBookings("ann"), await people.patients("desk"),
      await people.patientDetail("desk", "ann"), await money.money({ from: today, to: today }), await activityList("changes"), await activityList("looked"),
      await reads.clinicianSchedule("doc", range), info.mock.calls,
    ];
    expect(JSON.stringify(seen)).not.toContain("OWN-WORDS");
    // The topics are only on the booking's own page.
    expect(JSON.stringify(seen.slice(1))).not.toMatch(/worry|something else/i);
  });

  it("keeps own words only beside 'something else', replaces them on a second try, and refuses long ones", async () => {
    const slotId = await addSlot(48);
    await start(slotId, { topicSlugs: ["not-sure"], ownWords: "first" });
    await start(slotId, { topicSlugs: ["not-sure"], ownWords: "second" });
    expect(await db.select({ words: bookingWords.words }).from(bookingWords)).toEqual([{ words: "second" }]);
    await start(slotId, { topicSlugs: ["worry"], ownWords: "third" });
    expect(await db.select().from(bookingWords)).toHaveLength(0);
    await expect(start(slotId, { topicSlugs: ["not-sure"], ownWords: "x".repeat(301) })).rejects.toEqual(wrong("ownWords"));
  });

  it("forgets the words of a booking that was never paid, after a week", async () => {
    const c = await start(await addSlot(48), { topicSlugs: ["not-sure"], ownWords: "words" });
    await db.update(booking).set({ holdExpiresAt: new Date(Date.now() - 1000) }).where(eq(booking.id, c.bookingId));
    await bookings.expireOldHolds();
    expect(await db.select().from(bookingWords)).toHaveLength(1);
    await db.update(booking).set({ createdAt: new Date(Date.now() - 8 * 24 * HOUR) }).where(eq(booking.id, c.bookingId));
    await bookings.expireOldHolds();
    expect(await db.select().from(bookingWords)).toHaveLength(0);
  });
});

describe("the questions before a session", () => {
  it("can all be skipped, one by one", async () => {
    const id = await paid(await addSlot(48));
    await bookings.submitIntake("ann", id, { goals: "Only this" });
    expect((await reads.clinicianSession("doc", id))!.intake).toMatchObject({ goals: "Only this", whatBringsYou: "", emergencyContactPhone: "" });
    await expect(bookings.submitIntake("ann", id, { emergencyContactPhone: "123" })).rejects.toEqual(wrong("emergencyContactPhone"));
  });
});

describe("clinic settings", () => {
  const place = { street: "Shop 4,Market Road", city: "New Delhi", state: "Delhi", postcode: "110 075", mapsLink: "https://maps.app.goo.gl/abc", phone: "98765 43210" };

  it("starts with the fixed facts, and remembers what changed and who did it", async () => {
    expect(await clinic.clinicFacts()).toEqual(clinicOf());
    await clinic.saveClinic("desk", "contact", place);
    const saved = await clinic.clinicFacts();
    expect(saved).toMatchObject({ address: "Shop 4, Market Road, New Delhi, Delhi 110075", phoneDisplay: "+91 98765 43210", whatsapp: "919876543210", changeHours: 24, ruleConfirmed: false });
    await clinic.saveClinic("desk", "rule", { changeHours: 48, maxMoves: 1 });
    expect(await clinic.clinicFacts()).toMatchObject({ changeHours: 48, maxMoves: 1, ruleConfirmed: true, city: "New Delhi", postcode: "110075" });
    const { items } = await activityList("changes");
    expect(items[0]).toMatchObject({ kind: "settings_changed", who: "desk@example.com", area: "settings", detail: "cancel rule from 24 hours to 2 days, moves from 2 to 1" });
    expect(items[1].detail).toBe("address, map link, phone number");
  });

  it("refuses links to other places and numbers that make no sense", async () => {
    await expect(clinic.saveClinic("desk", "contact", { ...place, mapsLink: "https://evil.example/maps" })).rejects.toEqual(wrong("mapsLink"));
    await expect(clinic.saveClinic("desk", "contact", { ...place, mapsLink: "https://maps.google.com.evil.example/" })).rejects.toEqual(wrong("mapsLink"));
    await expect(clinic.saveClinic("desk", "contact", { ...place, postcode: "12" })).rejects.toEqual(wrong("postcode"));
    await expect(clinic.saveClinic("desk", "rule", { changeHours: -1, maxMoves: 99 })).rejects.toEqual(wrong("changeHours"));
    expect((await clinic.clinicFacts()).city).toBe("New Delhi");
  });

  it("makes the new cancel rule count at once", async () => {
    const id = await paid(await addSlot(36));
    expect((await reads.patientBookings("ann"))[0]).toMatchObject({ canCancel: true, canReschedule: true });
    await clinic.saveClinic("desk", "rule", { changeHours: 48, maxMoves: 0 });
    expect((await reads.patientBookings("ann"))[0]).toMatchObject({ canCancel: false, canReschedule: false });
    await expect(bookings.cancelBooking({ id: "ann", role: "patient" }, id)).rejects.toEqual(code("TOO_LATE"));
    await clinic.saveClinic("desk", "rule", { changeHours: 2, maxMoves: 0 });
    await expect(bookings.rescheduleBooking({ id: "ann", role: "patient" }, id, await addSlot(72))).rejects.toEqual(code("LIMIT_REACHED"));
    expect(await bookings.cancelBooking({ id: "ann", role: "patient" }, id)).toEqual({ refundPaise: 11_100 });
    expect(changeRule({ changeHours: 48 })).toBe("Free to change or cancel until 2 days before.");
  });

  it("adds, renames, moves and hides topics without touching old bookings", async () => {
    const id = await paid(await addSlot(48), { topicSlugs: ["worry"] });
    const { slug } = await clinic.addTopic("desk", { label: " Exam  stress " });
    expect(slug).toBe("exam-stress");
    expect((await clinic.staffTopics()).map((t) => t.slug)).toEqual([...TOPICS, "exam-stress", "not-sure"]);
    await expect(clinic.addTopic("desk", { label: "exam STRESS" })).rejects.toEqual(wrong("label"));
    // Nobody helps with it yet, so patients do not see it.
    expect((await reads.bookingOptions()).topics.map((t) => t.slug)).toEqual(["worry", "sleep", "not-sure"]);
    await clinic.moveTopic("desk", "exam-stress", -1);
    expect((await clinic.staffTopics()).map((t) => t.slug)).toEqual(["worry", "sleep", "burnout", "exam-stress", "grief", "not-sure"]);
    expect(await clinic.moveTopic("desk", "worry", -1)).toEqual({ moved: false });
    await clinic.renameTopic("desk", "sleep", { label: "Trouble sleeping" });
    await clinic.hideTopic("desk", "worry", true);
    expect((await reads.bookingOptions()).topics.map((t) => t.label)).toEqual(["Trouble sleeping", "Something else, or not sure"]);
    expect((await reads.clinicianSession("doc", id))!.topics).toEqual(["Worry"]);
    await expect(start(await addSlot(50), { topicSlugs: ["worry"] })).rejects.toEqual(wrong("topicSlugs"));
    await expect(clinic.hideTopic("desk", "not-sure", true)).rejects.toEqual(code("WRONG_STATE"));
    await clinic.hideTopic("desk", "worry", false);
    expect((await staffTherapists()).therapists.find((t) => t.id === docId)!.topicSlugs).toEqual(["worry"]);
  });

  it("deletes a removed topic for good, but never one that a booking still shows", async () => {
    const id = await paid(await addSlot(48), { topicSlugs: ["sleep", "worry"] });
    await clinic.addTopic("desk", { label: "Exam stress" });
    await expect(clinic.deleteTopic("desk", "exam-stress")).rejects.toMatchObject({ code: "WRONG_STATE" }); // still shown
    for (const slug of ["worry", "sleep", "exam-stress"]) await clinic.hideTopic("desk", slug, true);
    expect((await clinic.staffTopics()).filter((t) => t.used).map((t) => t.slug).sort()).toEqual(["sleep", "worry"]);
    for (const slug of ["worry", "sleep"]) await expect(clinic.deleteTopic("desk", slug)).rejects.toMatchObject({ code: "WRONG_STATE" });
    await expect(clinic.deleteTopic("desk", "not-sure")).rejects.toMatchObject({ code: "WRONG_STATE" });
    await clinic.deleteTopic("desk", "exam-stress");
    await expect(clinic.deleteTopic("desk", "exam-stress")).rejects.toEqual(code("NOT_FOUND"));
    expect((await clinic.staffTopics()).map((t) => t.slug)).toEqual(expect.not.arrayContaining(["exam-stress"]));
    expect((await reads.clinicianSession("doc", id))!.topics).toEqual(["Sleep", "Worry"]);
    expect((await activityList("changes")).items[0]).toMatchObject({ kind: "topic_deleted", detail: "Exam stress" });
  });

  it("forgets a deleted topic in what a therapist has sent but nobody has approved yet", async () => {
    await clinic.addTopic("desk", { label: "Exam stress" });
    const { therapist: t } = await edits.myProfile(await ownTherapist("doc"));
    await edits.sendEdit("doc", docId, {
      name: t.name, title: t.title, qualifications: t.qualifications, registration: t.registration ?? "", bio: "New words.", languages: t.languages, topicSlugs: ["sleep", "exam-stress"],
    });
    await clinic.hideTopic("desk", "exam-stress", true);
    await clinic.deleteTopic("desk", "exam-stress");
    const waiting = (await edits.waitingEdit(docId))!;
    await edits.approveEdit("desk", waiting.id, waiting.sentAt);
    expect((await staffTherapists()).therapists.find((x) => x.id === docId)).toMatchObject({ bio: "New words.", topicSlugs: ["sleep"] });
  });

  it("moves a topic past the removed ones in one step", async () => {
    await clinic.hideTopic("desk", "sleep", true);
    await clinic.moveTopic("desk", "burnout", -1);
    expect((await clinic.staffTopics()).filter((t) => !t.hidden).map((t) => t.slug)).toEqual(["burnout", "worry", "grief", "not-sure"]);
  });

  it("keeps a patient's own words only while the clinic asks for them", async () => {
    const words = async (id: string) => (await reads.clinicianSession("doc", id))!.ownWords;
    const asked = { topicSlugs: ["not-sure"], ownWords: "Something of my own" };
    expect((await clinic.clinicFacts()).ownWords).toBe(true);
    expect(await words(await paid(await addSlot(48), asked))).toBe("Something of my own");
    await clinic.saveClinic("desk", "words", { ownWords: false });
    expect(await words(await paid(await addSlot(52), asked))).toBeNull();
    expect((await activityList("changes")).items.map((i) => i.detail)).toContain("patients can no longer write in their own words");
    await expect(clinic.saveClinic("desk", "words", { ownWords: "yes" })).rejects.toMatchObject({ code: "INVALID_INPUT" });
  });
});

describe("a therapist's own profile", () => {
  const mine = async (extra: Partial<MyProfileInput> = {}): Promise<MyProfileInput> => {
    const { therapist: t } = await edits.myProfile(await ownTherapist("doc"));
    return { name: t.name, title: t.title, qualifications: t.qualifications, registration: t.registration ?? "", bio: t.bio, languages: t.languages, topicSlugs: t.topicSlugs, ...extra };
  };
  const row = async () => (await db.select().from(therapist).where(eq(therapist.id, docId)))[0];

  it("changes nothing on the website until the admin approves", async () => {
    expect(await edits.sendEdit("doc", docId, await mine())).toEqual({ waiting: false });
    await edits.sendEdit("doc", docId, await mine({ bio: "New words.", photo: JPEG }));
    expect((await row()).bio).toBe("Example text.");
    expect((await reads.bookingOptions()).therapists.find((t) => t.id === docId)!.bio).toBe("Example text.");
    const waiting = (await edits.waitingEdit(docId))!;
    expect(waiting).toMatchObject({ draft: { bio: "New words." }, photo: "new", photoBase64: JPEG });
    // The admin changes something else in the meantime. That stays.
    await db.update(therapist).set({ title: "Senior counsellor", feeClinicPaise: 22_200 }).where(eq(therapist.id, docId));
    await edits.approveEdit("desk", waiting.id, waiting.sentAt);
    expect(await row()).toMatchObject({ bio: "New words.", title: "Senior counsellor", feeClinicPaise: 22_200, feeOnlinePaise: 10_100, sessionMinutes: 50 });
    expect((await row()).photoUrl).toContain(docId);
    expect(await edits.waitingEdit(docId)).toBeNull();
    expect((await edits.myProfile(await ownTherapist("doc"))).approvedAt).not.toBeNull();
    expect((await db.select().from(therapistEdit))[0]).toMatchObject({ status: "approved", draft: null, photoBase64: null, decidedBy: "desk" });
    expect((await activityList("changes")).items[0]).toMatchObject({ kind: "therapist_edit_approved", who: "desk@example.com", subject: "Doc" });
  });

  it("never takes a fee, a session length or a login from a therapist", async () => {
    await edits.sendEdit("doc", docId, { ...(await mine({ title: "Psychologist" })), feeClinicPaise: 999_900, sessionMinutes: 10, published: false } as MyProfileInput);
    const waiting = (await edits.waitingEdit(docId))!;
    expect(waiting.draft).toEqual({ title: "Psychologist" });
    await edits.approveEdit("desk", waiting.id, waiting.sentAt);
    expect(await row()).toMatchObject({ title: "Psychologist", feeClinicPaise: 11_100, sessionMinutes: 50, published: true });
  });

  it("comes back with a note, can be sent again or taken back, and only one waits", async () => {
    await edits.sendEdit("doc", docId, await mine({ bio: "One." }));
    await edits.sendEdit("doc", docId, await mine({ bio: "Two." }));
    const waiting = (await edits.waitingEdit(docId))!;
    expect(await db.select().from(therapistEdit)).toHaveLength(1);
    await edits.returnEdit("desk", waiting.id, waiting.sentAt, "Please add your degree.");
    expect(await edits.waitingEdit(docId)).toBeNull();
    expect((await edits.myProfile(await ownTherapist("doc"))).edit).toMatchObject({ status: "returned", note: "Please add your degree.", draft: { bio: "Two." } });
    await expect(edits.approveEdit("desk", waiting.id, waiting.sentAt)).rejects.toEqual(code("WRONG_STATE"));
    await edits.sendEdit("doc", docId, await mine({ bio: "Three." }));
    expect((await overview()).editsWaiting).toEqual([{ therapistId: docId, name: "Doc" }]);
    await edits.withdrawEdit(docId);
    expect((await edits.myProfile(await ownTherapist("doc"))).edit).toBeNull();
    expect((await row()).bio).toBe("Example text.");
  });

  it("is not approved when it changed after the admin opened it", async () => {
    await edits.sendEdit("doc", docId, await mine({ bio: "One." }));
    const seen = (await edits.waitingEdit(docId))!;
    await db.update(therapistEdit).set({ updatedAt: new Date(Date.now() + 5000), draft: { bio: "Something else." } });
    await expect(edits.approveEdit("desk", seen.id, seen.sentAt)).rejects.toEqual(code("WRONG_STATE"));
    expect((await row()).bio).toBe("Example text.");
  });

  it("refuses empty words and unknown topics", async () => {
    await expect(edits.sendEdit("doc", docId, await mine({ name: " " }))).rejects.toEqual(wrong("name"));
    await expect(edits.sendEdit("doc", docId, await mine({ topicSlugs: ["made-up"] }))).rejects.toEqual(wrong("topicSlugs"));
    await expect(edits.sendEdit("doc", docId, await mine({ photo: "not a picture" }))).rejects.toEqual(wrong("photo"));
  });
});

describe("patients and money", () => {
  it("lists patients with what they paid, and finds them by name, phone and booking number", async () => {
    const id = await paid(await addSlot(48));
    await past(id);
    await paid(await addSlot(72));
    await atClinic(await addSlot(50, otherId));
    await start(await addSlot(90), {}, { id: "ben", email: "ben@example.com" }); // never paid, so not a patient yet
    const { patients: all, total } = await people.patients("desk");
    expect(total).toBe(2);
    const one = all.find((p) => p.id === "ann")!;
    expect(one).toMatchObject({ name: "Test Person", phone: "+919876543210", sessions: 1, paidPaise: 22_200 });
    expect(one.next).not.toBeNull();
    const [b] = await db.select().from(booking).where(eq(booking.id, id));
    for (const find of ["test per", "ANN@", "43210", b.reference.toLowerCase()]) {
      expect((await people.patients("desk", find)).patients.map((p) => p.name)).toContain("Test Person");
    }
    expect((await people.patients("desk", "%")).patients).toHaveLength(0);
    const detail = (await people.patientDetail("desk", "ann"))!;
    expect(detail.bookings).toHaveLength(2);
    expect(await people.patientDetail("desk", "ben")).toBeNull();
    expect((await db.select().from(accessLog)).map((l) => l.action)).toContain("patient_viewed");
  });

  it("corrects a name or number and says so in the record", async () => {
    await paid(await addSlot(48));
    await people.changePatient("desk", "ann", { fullName: "Test Persons", phone: "98765 43211" });
    expect((await db.select().from(patientProfile))[0]).toMatchObject({ fullName: "Test Persons", phone: "+919876543211" });
    await expect(people.changePatient("desk", "ann", { fullName: "", phone: "1" })).rejects.toEqual(wrong("phone"));
    await expect(people.changePatient("desk", "nobody", { fullName: "X Y", phone: "98765 43211" })).rejects.toEqual(code("NOT_FOUND"));
    expect((await activityList("changes")).items[0]).toMatchObject({ kind: "patient_changed", detail: "name and phone number", area: "patient" });
  });

  it("adds up online money, money at the clinic and refunds", async () => {
    const kept = await paid(await addSlot(48));
    const back = await paid(await addSlot(72));
    await bookings.cancelBooking(desk, back);
    const desked = await atClinic(await addSlot(50, otherId));
    await money.recordClinicPayment("desk", { bookingId: desked, amountPaise: 150_000, method: "upi", receivedOn: today });
    await expect(money.recordClinicPayment("desk", { bookingId: desked, amountPaise: 100, method: "cash", receivedOn: today })).rejects.toEqual(code("WRONG_STATE"));
    await expect(money.recordClinicPayment("desk", { bookingId: kept, amountPaise: 100, method: "cash", receivedOn: today })).rejects.toEqual(code("WRONG_STATE"));
    await expect(money.recordClinicPayment("desk", { bookingId: desked, amountPaise: 1, method: "cash", receivedOn: today })).rejects.toEqual(wrong("amountPaise"));
    const report = await money.money({ from: today, to: today });
    expect(report).toMatchObject({ receivedPaise: 172_200, onlinePaise: 22_200, clinicPaise: 150_000, refundedPaise: 11_100, waitingPaise: 0, netPaise: 161_100, testMoney: true });
    expect(report.points).toEqual([expect.objectContaining({ date: today, amountPaise: 161_100 })]);
    expect(report.rows).toHaveLength(4);
    const [entry] = report.rows.filter((r) => r.way === "upi");
    await money.removeClinicPayment("desk", entry.id);
    expect((await money.money({ from: today, to: today })).netPaise).toBe(11_100);
    await expect(money.removeClinicPayment("desk", entry.id)).rejects.toEqual(code("NOT_FOUND"));
    expect((await activityList("changes")).items.map((i) => i.kind)).toEqual(expect.arrayContaining(["clinic_payment_added", "clinic_payment_removed"]));
  });

  it("names sessions that took place without a payment, and counts what happened to them", async () => {
    const done = await atClinic(await addSlot(50));
    await past(done, 30);
    await bookings.recordOutcome(desk, done, "completed");
    const missed = await atClinic(await addSlot(70), "dev@example.com");
    await past(missed, 30.95);
    await bookings.recordOutcome(desk, missed, "no_show");
    const report = await money.money({ from: addDays(today, -5), to: today });
    expect(report.unpaid.map((u) => u.bookingId)).toEqual([done]);
    expect(report.therapists.find((t) => t.id === docId)).toMatchObject({ completed: 1, missed: 1, netPaise: 0 });
  });

  it("shows a refund that is not back yet as waiting, not as gone", async () => {
    const id = await paid(await addSlot(48));
    await db.update(payment).set({ status: "refund_pending" }).where(eq(payment.bookingId, id));
    expect(await money.money({ from: today, to: today })).toMatchObject({ netPaise: 11_100, waitingPaise: 11_100, refundedPaise: 0 });
    expect((await overview()).refundsWaiting).toBe(1);
  });

  it("keeps a year at most, and groups a long time by month", async () => {
    await expect(money.money({ from: today, to: addDays(today, -1) })).rejects.toEqual(wrong("to"));
    await expect(money.money({ from: "2025-01-01", to: "2026-06-01" })).rejects.toEqual(wrong("to"));
    expect((await money.money({ from: "2025-04-01", to: "2026-03-31" })).points).toHaveLength(12);
  });

  it("downloads a table that opens safely in Excel", async () => {
    await start(await addSlot(48), { fullName: "=HYPERLINK(1), x" });
    const id = await paid(await addSlot(49), { fullName: "=HYPERLINK(1), x" });
    const text = await money.moneyCsv("desk", { from: today, to: today }, "payments");
    expect(text.startsWith("\uFEFFDate,What,Amount (INR)")).toBe(true);
    expect(text).toContain('"\'=HYPERLINK(1), x"');
    expect(text).toContain(",111,Online,");
    expect(text).not.toMatch(/worry/i);
    expect(await money.moneyCsv("desk", { from: today, to: today }, "therapists")).toContain("Doc,111,0,0,0,0");
    expect((await db.select().from(activity)).filter((a) => a.kind === "money_downloaded")).toHaveLength(2);
    expect(id).toBeTruthy();
  });
});

describe("the first page and the record", () => {
  it("counts sessions, free times and new patients", async () => {
    await paid(await addSlot(48));
    await addSlot(72);
    await addSlot(50, otherId);
    const seen = await overview();
    expect(seen.week).toHaveLength(7);
    expect(seen.week.reduce((n, d) => n + d.sessions, 0)).toBe(1);
    expect(seen.week.reduce((n, d) => n + d.free, 0)).toBe(2);
    expect(seen.month).toMatchObject({ netPaise: 11_100, newPatients: 1 });
    expect(seen.therapists.map((t) => [t.name, t.sessions, t.free])).toEqual([["Doc", 1, 1], ["Other", 0, 1]]);
  });

  it("goes back page by page without missing or repeating anything", async () => {
    await db.insert(activity).values(Array.from({ length: 130 }, (_, i) => ({ actorId: "desk", kind: "topic_added", detail: `n${i}`, createdAt: new Date(Date.now() - i * 60_000) })));
    const seen: string[] = [];
    let before: string | undefined;
    for (let page = 0; page < 5; page++) {
      const { items, older } = await activityList("changes", before);
      seen.push(...items.map((i) => i.id));
      if (!older) break;
      before = older;
    }
    expect(seen).toHaveLength(130);
    expect(new Set(seen).size).toBe(130);
  });
});

describe("the calendar", () => {
  const b = { id: "x", bookingId: "x", reference: "TP-ABC", startsAt: "2030-01-10T12:30:00.000Z", endsAt: "2030-01-10T13:20:00.000Z", format: "clinic" as const };

  it("opens Google Calendar with the registered email and nothing private", () => {
    const link = new URL(googleCalendarLink(b, "Dwarka, New Delhi", "https://example.com/account", "ann@example.com"));
    expect(link.origin).toBe("https://calendar.google.com");
    expect(Object.fromEntries(link.searchParams)).toEqual({
      action: "TEMPLATE", text: "Appointment", dates: "20300110T123000Z/20300110T132000Z", ctz: "Asia/Kolkata", location: "Dwarka, New Delhi",
      details: "TP-ABC\nhttps://example.com/account", authuser: "ann@example.com",
    });
  });

  it("moves and cancels the same entry by email", () => {
    const invite = (kind: "confirmed" | "rescheduled" | "cancelled" | "reminder", changes: number) => bookingInvite(
      kind, { ...b, startsAt: new Date(b.startsAt), endsAt: new Date(b.endsAt), to: "ann@example.com", changes }, "Dwarka", "clinic@example.com",
    );
    const first = invite("confirmed", 0)!;
    expect(first.method).toBe("REQUEST");
    expect(first.file).toContain("METHOD:REQUEST\r\n");
    expect(first.file).toContain("SEQUENCE:0\r\nSTATUS:CONFIRMED\r\nORGANIZER:mailto:clinic@example.com\r\n");
    expect(invite("rescheduled", 1)!.file).toContain("SEQUENCE:1");
    const gone = invite("cancelled", 2)!;
    expect(gone.file).toContain("METHOD:CANCEL\r\n");
    expect(gone.file).toContain("SEQUENCE:2\r\nSTATUS:CANCELLED");
    for (const { file } of [first, gone]) {
      expect(file).toContain("UID:x@the-pause");
      expect(file).not.toMatch(/therap|session|mental|psych/i);
    }
    expect(invite("reminder", 0)).toBeUndefined();
  });

  it("cuts long lines by bytes, also in other scripts", () => {
    const file = calendarEntry(b, "द्वारका सेक्टर बारह ".repeat(8), "https://example.com/account", "2030-01-01T00:00:00.000Z");
    expect(file.split("\r\n").every((line) => new TextEncoder().encode(line).length <= 75)).toBe(true);
    expect(file.replace(/\r\n /g, "")).toContain("द्वारका सेक्टर बारह ".repeat(8));
  });
});
