import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import type { Db } from "@/db";
import { therapist, therapistApplication, therapistEvent, therapistPhoto, topic, user } from "@/db/schema";
import type { ApplicationDraft, SaveApplicationInput, TherapistInput } from "@/lib/contracts";
import { createTestDb } from "./setup-db";

const holder = vi.hoisted(() => ({ db: undefined as unknown }));
vi.mock("@/db", () => ({ getDb: () => holder.db }));

import * as applications from "@/server/core/applications";

let db: Db;
let close: () => Promise<void>;
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]).toString("base64");
const DAY = 86_400_000;

const draft = (extra: Partial<ApplicationDraft> = {}): ApplicationDraft => ({
  name: "Made Up", title: "Example title", qualifications: "Example degree", registration: "", bio: "Example text.",
  languages: ["English"], topicSlugs: ["worry"], sessionMinutes: 50, feeClinicPaise: 11_100, feeOnlinePaise: null, email: "made.up@example.com", ...extra,
});
const profile = (extra: Partial<TherapistInput> = {}): TherapistInput => {
  const { email: _email, sessionMinutes, ...rest } = draft();
  void _email;
  return { ...rest, sessionMinutes: sessionMinutes!, ...extra };
};
const invite = async (name = "Dr Example") => (await applications.inviteTherapist("desk", name)).link.split("/join/")[1];
const save = (token: string, extra: Partial<ApplicationDraft> = {}, rest: Partial<SaveApplicationInput> = {}) =>
  applications.saveApplication({ token, draft: draft(extra), send: false, ...rest });
const only = async () => (await db.select().from(therapistApplication))[0];
const approve = (id: string, extra: Partial<Parameters<typeof applications.approveApplication>[1]> = {}) =>
  applications.approveApplication("desk", { id, therapist: profile(), email: "", isDemo: false, show: false, ...extra });
const failure = (code: string) => expect.objectContaining({ code });

beforeAll(async () => {
  ({ db, close } = await createTestDb());
  holder.db = db;
});
afterAll(() => close());

beforeEach(async () => {
  vi.unstubAllEnvs();
  vi.stubEnv("BETTER_AUTH_SECRET", "only-for-tests-0123456789-0123456789");
  vi.stubEnv("BETTER_AUTH_URL", "https://pause.example");
  await db.execute(sql`truncate "user", therapist, topic, usage_counter cascade`);
  await db.insert(user).values({ id: "desk", email: "desk@example.com", name: "", role: "coordinator" });
  await db.insert(topic).values([{ slug: "worry", label: "Worry", displayOrder: 0 }, { slug: "sleep", label: "Sleep", displayOrder: 1 }]);
});

it("goes from a private link to a hidden profile, and keeps nothing behind", async () => {
  const token = await invite();
  expect(await applications.openApplication(token)).toMatchObject({ status: "open", draft: { name: "Dr Example" }, topics: [{ slug: "worry" }, { slug: "sleep" }], missing: [] });
  expect(await applications.listApplications()).toMatchObject([{ name: "Dr Example", state: "invited", link: `https://pause.example/join/${token}` }]);

  // Half of it, then the rest another day.
  const { sent, wrong } = await save(token, { title: "", sessionMinutes: null, email: "" }, { photo: JPEG });
  expect(sent).toBe(false);
  expect(Object.keys(wrong).sort()).toEqual(["email", "sessionMinutes", "title"]);
  expect(await applications.openApplication(token)).toMatchObject({
    draft: { name: "Made Up", title: "" }, photo: JPEG, missing: expect.arrayContaining(["title", "sessionMinutes", "email"]),
  });
  expect(await applications.listApplications()).toMatchObject([{ name: "Made Up", state: "started" }]);
  expect((await save(token, { title: "" }, { send: true })).sent).toBe(false);
  const { id } = await only();
  expect(await applications.sentApplication(id)).toBeNull();
  expect(await save(token, {}, { send: true })).toEqual({ sent: true, wrong: {} });

  // The link no longer shows what was written, and cannot change it.
  expect(await applications.openApplication(token)).toMatchObject({ status: "sent", draft: { name: "", email: "" }, photo: null });
  await save(token, { name: "Someone Else" });
  expect(await applications.sentApplication(id)).toMatchObject({ draft: { name: "Made Up" }, photo: JPEG });
  expect(await db.select().from(therapist)).toHaveLength(0);

  const added = await approve(id, { therapist: profile({ title: "Changed by the admin" }), email: "made.up@example.com" });
  const [row] = await db.select().from(therapist);
  expect(row).toMatchObject({ id: added.id, title: "Changed by the admin", published: false, isDemo: false });
  expect(await db.select().from(therapistPhoto)).toMatchObject([{ jpegBase64: JPEG }]);
  const [login] = await db.select().from(user).where(eq(user.email, "made.up@example.com"));
  expect(login).toMatchObject({ id: row.userId, role: "clinician" });
  expect((await db.select().from(therapistEvent).orderBy(therapistEvent.createdAt)).map((e) => e.kind).sort()).toEqual(["approved", "login_set"]);
  expect(await only()).toMatchObject({ status: "approved", draft: null, photoBase64: null, decidedBy: "desk", therapistId: row.id });
  // The same link then says that they are in, and nothing else.
  expect(await applications.openApplication(token)).toMatchObject({ status: "approved", hasLogin: true, draft: { name: "", email: "" }, photo: null, topics: [] });
  await expect(save(token)).rejects.toEqual(failure("NOT_FOUND"));
  await expect(approve(id)).rejects.toEqual(failure("WRONG_STATE"));
  expect(await applications.listApplications()).toEqual([]);
});

it("opens only for a genuine link that is still good", async () => {
  const token = await invite();
  const { id } = await only();
  const other = `${token[0] === "A" ? "B" : "A"}${token.slice(1)}`;
  for (const bad of ["", "x", id, other, `${token.slice(0, -2)}AA`, `${token}A`]) {
    expect(await applications.openApplication(bad)).toBeNull();
    await expect(save(bad)).rejects.toEqual(failure("NOT_FOUND"));
  }
  await db.update(therapistApplication).set({ expiresAt: new Date(Date.now() - 1000) });
  expect(await applications.openApplication(token)).toBeNull();
  await expect(save(token)).rejects.toEqual(failure("NOT_FOUND"));
  expect(await applications.listApplications()).toMatchObject([{ state: "expired" }]);
});

it("takes only the answers of the form, and only small ones", async () => {
  const token = await invite();
  await save(token, { role: "coordinator", published: true } as Partial<ApplicationDraft>);
  expect(Object.keys((await only()).draft!).sort()).toEqual(Object.keys(draft()).sort());
  await expect(save(token, { bio: "a".repeat(1501) })).rejects.toEqual(failure("INVALID_INPUT"));
  await expect(save(token, {}, { photo: Buffer.from("<script>").toString("base64") })).rejects.toEqual(failure("INVALID_INPUT"));
  await expect(save(token, {}, { photo: `/9j/${"A".repeat(700_000)}` })).rejects.toEqual(failure("INVALID_INPUT"));
  expect((await save(token, { sessionMinutes: 5 }, { send: true })).wrong).toHaveProperty("sessionMinutes");
  await expect(applications.inviteTherapist("desk", " ")).rejects.toEqual(failure("INVALID_INPUT"));
});

it("can come back for a change, and opens the same link again", async () => {
  const token = await invite();
  const { id } = await only();
  await expect(applications.returnApplication("desk", id, "Too early")).rejects.toEqual(failure("WRONG_STATE"));
  await save(token, {}, { send: true });
  await db.update(therapistApplication).set({ expiresAt: new Date(Date.now() - DAY) });
  await expect(applications.returnApplication("desk", id, " ")).rejects.toEqual(failure("INVALID_INPUT"));
  expect((await applications.returnApplication("desk", id, "Please add a photo.")).link).toContain(token);
  expect(await applications.openApplication(token)).toMatchObject({ status: "open", note: "Please add a photo.", draft: { name: "Made Up" } });
  expect(await applications.listApplications()).toMatchObject([{ state: "returned" }]);
  await save(token, {}, { send: true, photo: JPEG });
  expect(await applications.listApplications()).toMatchObject([{ state: "sent" }]);
});

it("deletes what was written when it is declined", async () => {
  const token = await invite();
  await save(token, {}, { send: true, photo: JPEG });
  const { id } = await only();
  await applications.closeApplication("desk", id);
  expect(await only()).toMatchObject({ status: "closed", draft: null, photoBase64: null, decidedBy: "desk" });
  expect(await applications.openApplication(token)).toBeNull();
  await expect(save(token)).rejects.toEqual(failure("NOT_FOUND"));
  await expect(approve(id)).rejects.toEqual(failure("WRONG_STATE"));
});

it("approves all of it or nothing", async () => {
  const token = await invite();
  await save(token, {}, { send: true });
  const { id } = await only();
  await db.insert(therapist).values({
    slug: "taken", name: "Taken", title: "t", qualifications: "q", bio: "b", languages: ["English"], sessionMinutes: 50, feeClinicPaise: 100, userId: "desk",
  });
  await expect(approve(id, { email: "desk@example.com", show: true })).rejects.toEqual(expect.objectContaining({ fields: { email: expect.any(String) } }));
  await expect(approve(id, { therapist: profile({ title: "" }) })).rejects.toEqual(failure("INVALID_INPUT"));
  expect(await db.select().from(therapist)).toHaveLength(1);
  expect((await only()).status).toBe("sent");
  const { id: added } = await approve(id, { show: true });
  expect((await db.select().from(therapist).where(eq(therapist.id, added)))[0]).toMatchObject({ published: true, userId: null });
});
