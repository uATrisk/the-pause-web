import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { siteContent } from "@/content/site";
import type { Db } from "@/db";
import { booking, session, slot, therapist, therapistEvent, therapistPhoto, topic, user } from "@/db/schema";
import type { CurrentUserDto, TherapistInput } from "@/lib/contracts";
import { llmsText, pageData } from "@/lib/seo";
import { createTestDb } from "./setup-db";

const holder = vi.hoisted(() => ({ db: undefined as unknown, indexable: false }));
vi.mock("@/db", () => ({ getDb: () => holder.db }));
vi.mock("@/lib/env", async (actual) => ({ ...(await actual<object>()), isSiteIndexable: () => holder.indexable }));
vi.mock("@/server/auth", () => ({ getAuth: () => { throw new Error("not used here"); } }));

import { startBooking } from "@/server/core/bookings";
import { emailReachesEveryone } from "@/server/core/env";
import { bookingOptions, clinicianSchedule } from "@/server/core/reads";
import { openSlots } from "@/server/core/slots";
import * as therapists from "@/server/core/therapists";
import { withTherapists } from "@/server/site-content";
import { actingAs, areasOf } from "@/server/viewer";

let db: Db;
let close: () => Promise<void>;
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]).toString("base64");

const input = (extra: Partial<TherapistInput> = {}): TherapistInput => ({
  name: "Made Up", title: "Example title", qualifications: "Example degree", registration: "", bio: "Example text.",
  languages: ["English", "Hindi"], topicSlugs: ["worry"], sessionMinutes: 50, feeClinicPaise: 11_100, feeOnlinePaise: null, ...extra,
});
const wrongField = (name: string) => expect.objectContaining({ code: "INVALID_INPUT", fields: expect.objectContaining({ [name]: expect.any(String) }) });
const add = async (extra: Partial<TherapistInput> = {}, isDemo = false) => (await therapists.addTherapist("desk", input(extra), isDemo)).id;
const row = async (id: string) => (await db.select().from(therapist).where(eq(therapist.id, id)))[0];
const person = async (email: string) => (await db.select().from(user).where(eq(user.email, email)))[0];
const events = async (id: string) =>
  (await db.select().from(therapistEvent).where(eq(therapistEvent.therapistId, id)).orderBy(therapistEvent.createdAt)).map((e) => e.kind);
const names = async () => (await bookingOptions()).therapists.map((t) => t.name);
async function slotFor(therapistId: string) {
  const startsAt = new Date(Date.now() + 48 * 3_600_000);
  const endsAt = new Date(startsAt.getTime() + 50 * 60_000);
  const [s] = await db.insert(slot).values({ therapistId, format: "clinic", startsAt, endsAt, blockedUntil: endsAt }).returning();
  return s.id;
}
const patientDetails = (slotId: string) => ({
  slotId, topicSlug: "worry", fullName: "Test Person", phone: "98765 43210", city: "Delhi", isAdult: true, isInIndia: true, feePaise: 11_100,
  consents: { privacy: true, treatment: true, telehealth: true },
});

beforeAll(async () => {
  ({ db, close } = await createTestDb());
  holder.db = db;
});
afterAll(() => close());

beforeEach(async () => {
  vi.unstubAllEnvs();
  holder.indexable = false;
  vi.stubEnv("PAYMENTS_MODE", "mock");
  vi.stubEnv("ONLINE_BOOKING_ENABLED", "true");
  await db.execute(sql`truncate "user", therapist, topic, usage_counter cascade`);
  await db.insert(user).values([
    { id: "desk", email: "desk@example.com", name: "", role: "coordinator" },
    { id: "ann", email: "ann@example.com", name: "" },
  ]);
  await db.insert(topic).values([{ slug: "worry", label: "Worry", displayOrder: 0 }, { slug: "sleep", label: "Sleep", displayOrder: 1 }]);
});

describe("adding and changing therapists", () => {
  it("writes typed answers one way, also those from before", async () => {
    const id = await add({ name: " anita  rao", title: "clinical psychologist", qualifications: "MA Psychology ,RCI licensed", languages: ["english,hindi"] });
    const tidy = { name: "Anita Rao", title: "Clinical psychologist", qualifications: "MA Psychology, RCI licensed", languages: ["English", "Hindi"] };
    expect(await row(id)).toMatchObject(tidy);
    // A profile that was saved before this rule existed.
    await db.update(therapist).set({ name: "anita rao", title: "clinical psychologist", languages: ["hindi , english"] }).where(eq(therapist.id, id));
    await therapists.showTherapist("desk", id, true);
    expect((await bookingOptions()).therapists[0]).toMatchObject(tidy);
    await expect(add({ languages: ["12", " "] })).rejects.toEqual(wrongField("languages"));
  });

  it("starts hidden, then shows and hides, and keeps a record", async () => {
    const id = await add();
    expect(await row(id)).toMatchObject({ slug: "made-up", published: false, isDemo: false, userId: null, registration: null });
    expect(await names()).toEqual([]);
    expect(await openSlots("made-up")).toBeNull();
    await therapists.showTherapist("desk", id, true);
    await therapists.showTherapist("desk", id, true); // pressing twice is harmless
    expect(await names()).toEqual(["Made Up"]);
    await therapists.showTherapist("desk", id, false);
    expect(await names()).toEqual([]);
    expect(await events(id)).toEqual(["added", "shown", "hidden"]);
  });

  it("gives everyone their own web address, and never changes it", async () => {
    const [first, second, third] = [await add(), await add(), await add({ name: "मेड अप" })];
    expect([(await row(first)).slug, (await row(second)).slug, (await row(third)).slug]).toEqual(["made-up", "made-up-2", "therapist"]);
    expect((await row(second)).displayOrder).toBeGreaterThan((await row(first)).displayOrder);
    await therapists.changeTherapist("desk", first, input({ name: "New Name", topicSlugs: ["sleep"], registration: "A-1" }));
    expect(await row(first)).toMatchObject({ slug: "made-up", name: "New Name", registration: "A-1" });
    expect((await therapists.staffTherapists()).therapists[0].topicSlugs).toEqual(["sleep"]);
  });

  it("explains every wrong field, and saves nothing", async () => {
    await expect(add({ name: " " })).rejects.toEqual(wrongField("name"));
    await expect(add({ languages: [] })).rejects.toEqual(wrongField("languages"));
    await expect(add({ topicSlugs: [] })).rejects.toEqual(wrongField("topicSlugs"));
    await expect(add({ topicSlugs: ["unknown"] })).rejects.toEqual(wrongField("topicSlugs"));
    await expect(add({ sessionMinutes: NaN })).rejects.toEqual(wrongField("sessionMinutes"));
    await expect(add({ sessionMinutes: 500 })).rejects.toEqual(wrongField("sessionMinutes"));
    await expect(add({ feeClinicPaise: NaN })).rejects.toEqual(wrongField("feeClinicPaise"));
    await expect(add({ feeClinicPaise: 10 })).rejects.toEqual(wrongField("feeClinicPaise"));
    await expect(add({ feeClinicPaise: null, feeOnlinePaise: null })).rejects.toEqual(wrongField("feeClinicPaise"));
    await expect(add({ photo: Buffer.from("<script>").toString("base64") })).rejects.toEqual(wrongField("photo"));
    await expect(add({ photo: "/9j/" + "A".repeat(700_000) })).rejects.toEqual(wrongField("photo"));
    expect(await db.select().from(therapist)).toHaveLength(0);
  });

  it("keeps, changes and removes a photo, and hides it with the profile", async () => {
    const id = await add({ photo: JPEG });
    const first = (await row(id)).photoUrl;
    expect(first).toMatch(new RegExp(`^/therapist-photos/${id}\\?v=`));
    expect(await therapists.therapistJpeg(id, false)).toBeNull();
    expect(await therapists.therapistJpeg(id, true)).toEqual(Buffer.from(JPEG, "base64"));
    await therapists.showTherapist("desk", id, true);
    expect(await therapists.therapistJpeg(id, false)).not.toBeNull();
    await therapists.changeTherapist("desk", id, input());
    expect((await row(id)).photoUrl).toBe(first);
    await therapists.changeTherapist("desk", id, input({ photo: null }));
    expect((await row(id)).photoUrl).toBeNull();
    expect(await db.select().from(therapistPhoto)).toHaveLength(0);
    expect(await therapists.therapistJpeg("not-an-id", true)).toBeNull();
  });
});

describe("test profiles beside real therapists", () => {
  it("takes test profiles off as soon as a real one is on the website, and back when none is", async () => {
    const fake = await add({ name: "Test One" }, true);
    const real = await add({ name: "Real One" });
    await therapists.showTherapist("desk", fake, true);
    const slotId = await slotFor(fake);
    expect(await names()).toEqual(["Test One"]);
    await therapists.showTherapist("desk", real, true);
    expect(await names()).toEqual(["Real One"]);
    expect(await openSlots("test-one")).toBeNull();
    await expect(startBooking({ id: "ann", email: "ann@example.com" }, patientDetails(slotId))).rejects.toEqual(wrongField("topicSlug"));
    expect((await therapists.staffTherapists()).therapists.map((t) => [t.name, t.published, t.bookable]))
      .toEqual([["Test One", true, false], ["Real One", true, true]]);
    await therapists.showTherapist("desk", real, false);
    expect(await names()).toEqual(["Test One"]);
  });

  it("shows real therapists on the public pages, with their own fees", async () => {
    const fake = await add({ name: "Test One" }, true);
    await therapists.showTherapist("desk", fake, true);
    for (const [name, sessionMinutes, feeClinicPaise] of [["Real One", 50, 150_000], ["Real Two", 60, 200_000]] as const) {
      await therapists.showTherapist("desk", await add({ name, sessionMinutes, feeClinicPaise }), true);
    }
    const { topics, therapists: people } = await therapists.publicTherapists();
    const content = withTherapists(siteContent, topics, people);
    expect(content.team.map((t) => t.name)).toEqual(["Real One", "Real Two"]);
    expect(content.team[0]).toMatchObject({ topics: { value: ["Worry"] }, registration: { status: "unconfirmed" }, fees: { value: { clinicPaise: 150_000 } } });
    expect(content.services[0]).toMatchObject({ sessionMinutes: { value: { from: 50, to: 60 } }, feePaise: { value: { from: 150_000, to: 200_000 } } });
  });

  it("shows test profiles on Our team only while testing, marked, and never their fees elsewhere", async () => {
    await therapists.showTherapist("desk", await add({ name: "Test One", feeClinicPaise: 77_700 }, true), true);
    const publicSite = async () => {
      const { topics, therapists: people } = await therapists.publicTherapists();
      return people.length > 0 ? withTherapists(siteContent, topics, people) : siteContent;
    };
    const content = await publicSite();
    expect(content.team).toMatchObject([{ name: "Test One", isTest: true }]);
    expect(content.services).toEqual(siteContent.services);
    for (const page of ["home", "services", "team", "fees"] as const) expect(JSON.stringify(pageData(page, content))).not.toMatch(/Test One|777/);
    expect(llmsText(content)).not.toMatch(/Test One|777/);

    holder.indexable = true;
    expect((await publicSite()).team.map((t) => t.name)).not.toContain("Test One");
    expect(await names()).toEqual([]);
    expect(await openSlots("test-one")).toBeNull();
  });

  it("turns a test profile into a real one and back, and records who did it", async () => {
    const [one, two] = [await add({ name: "Test One" }, true), await add({ name: "Test Two" }, true)];
    for (const id of [one, two]) await therapists.showTherapist("desk", id, true);
    expect(await names()).toEqual(["Test One", "Test Two"]);
    await therapists.setTest("desk", one, false);
    await therapists.setTest("desk", one, false);
    expect(await names()).toEqual(["Test One"]);
    expect(await row(one)).toMatchObject({ isDemo: false, published: true });
    await therapists.setTest("desk", one, true);
    expect(await names()).toEqual(["Test One", "Test Two"]);
    expect(await events(one)).toEqual(["added", "shown", "made_real", "made_test"]);
    await expect(therapists.setTest("desk", "00000000-0000-4000-8000-000000000000", true)).rejects.toEqual(expect.objectContaining({ code: "NOT_FOUND" }));
  });

  it("knows who still has no times", async () => {
    const id = await add();
    const hasTimes = async () => (await therapists.staffTherapists()).therapists[0].hasTimes;
    expect(await hasTimes()).toBe(false);
    const slotId = await slotFor(id);
    expect(await hasTimes()).toBe(true);
    await db.update(slot).set({ removedAt: new Date() }).where(eq(slot.id, slotId));
    expect(await hasTimes()).toBe(false);
  });
});

describe("therapist logins", () => {
  it("opens the schedule for a new email, and a later email replaces it", async () => {
    const id = await add();
    await therapists.setTherapistLogin("desk", id, " First@Example.com ");
    const first = await person("first@example.com");
    expect(first.role).toBe("clinician");
    expect((await row(id)).userId).toBe(first.id);
    await db.insert(session).values({ id: "s1", token: "t1", userId: first.id, expiresAt: new Date(Date.now() + 1e6) });
    await therapists.setTherapistLogin("desk", id, "second@example.com");
    expect((await person("first@example.com")).role).toBe("patient");
    expect(await db.select().from(session)).toHaveLength(0);
    expect((await row(id)).userId).toBe((await person("second@example.com")).id);
    await therapists.removeTherapistLogin("desk", id);
    expect((await row(id)).userId).toBeNull();
    expect((await person("second@example.com")).role).toBe("patient");
    expect(await events(id)).toEqual(["added", "login_set", "login_set", "login_removed"]);
  });

  it("refuses an email that belongs to another therapist, to a patient with bookings, or to nobody", async () => {
    const [one, two] = [await add({ name: "Real One" }), await add({ name: "Real Two" })];
    await therapists.showTherapist("desk", one, true);
    await therapists.setTherapistLogin("desk", one, "one@example.com");
    await expect(therapists.setTherapistLogin("desk", two, "one@example.com")).rejects.toEqual(wrongField("email"));
    await startBooking({ id: "ann", email: "ann@example.com" }, patientDetails(await slotFor(one)));
    await expect(therapists.setTherapistLogin("desk", two, "ann@example.com")).rejects.toEqual(wrongField("email"));
    await expect(therapists.setTherapistLogin("desk", two, "not an email")).rejects.toEqual(wrongField("email"));
    expect((await row(two)).userId).toBeNull();
    expect((await person("ann@example.com")).role).toBe("patient");
  });
});

describe("one login with several areas", () => {
  const login = async (id: string, role: CurrentUserDto["role"]): Promise<CurrentUserDto> =>
    ({ id, email: `${id}@example.com`, role, areas: await areasOf(id, role), fullName: null, phone: null });

  it("lets the admin book as a patient, with only a patient's rights", async () => {
    const id = await add();
    await therapists.showTherapist("desk", id, true);
    const desk = await login("desk", "coordinator");
    expect(desk.areas).toEqual(["coordinator", "patient"]);
    expect(actingAs(desk, "clinician")).toBeNull();
    const asPatient = actingAs(desk, "patient")!;
    expect(asPatient.role).toBe("patient");
    await startBooking(asPatient, patientDetails(await slotFor(id)));
    expect(await db.select().from(booking)).toMatchObject([{ patientId: "desk" }]);
  });

  it("gives the admin the therapist area only while their own profile is linked", async () => {
    const id = await add();
    await therapists.setTherapistLogin("desk", id, "desk@example.com");
    expect((await person("desk@example.com")).role).toBe("coordinator");
    const desk = await login("desk", "coordinator");
    expect(desk.areas).toEqual(["coordinator", "clinician", "patient"]);
    expect(actingAs(desk, "clinician")!.role).toBe("clinician");
    expect(await clinicianSchedule("desk", { from: "2026-01-01", to: "2026-01-02" })).toEqual([]);
    await therapists.removeTherapistLogin("desk", id);
    expect((await person("desk@example.com")).role).toBe("coordinator");
    expect(await areasOf("desk", "coordinator")).toEqual(["coordinator", "patient"]);
  });

  it("keeps patients and therapists in their one area", async () => {
    for (const [role, others] of [["patient", ["clinician", "coordinator"]], ["clinician", ["patient", "coordinator"]]] as const) {
      const someone = await login("ann", role);
      expect(someone.areas).toEqual([role]);
      for (const other of others) expect(actingAs(someone, other)).toBeNull();
    }
  });
});

it("knows when login codes reach only the owner of the email account", () => {
  vi.stubEnv("RESEND_API_KEY", "made-up");
  vi.stubEnv("EMAIL_FROM", "");
  expect(emailReachesEveryone()).toBe(false);
  vi.stubEnv("EMAIL_FROM", "The Pause <hello@the-clinic.example>");
  expect(emailReachesEveryone()).toBe(true);
});
