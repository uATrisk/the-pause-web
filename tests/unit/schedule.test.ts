import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "@/db";
import { accessLog, booking, bookingEvent, emailJob, patientProfile, slot, therapist, topic, user } from "@/db/schema";
import type { PatientBookingDto } from "@/lib/contracts";
import { calendarEntry } from "@/lib/calendar";
import { addDays, indiaToday } from "@/lib/dates";
import { formatPhone } from "@/lib/format";
import { sortSessions } from "@/lib/sessions";
import { createTestDb } from "./setup-db";

const holder = vi.hoisted(() => ({ db: undefined as unknown }));
vi.mock("@/db", () => ({ getDb: () => holder.db }));

import { cleanTests } from "@/scripts/clean-tests";
import { bookForPatient, cancelBooking, saveDetails, setAudioOnly, setMeetingUrl } from "@/server/core/bookings";
import { bookingOptions, clinicianSession, patientBookings, staffSlots } from "@/server/core/reads";
import { changeSlot, createSlots, removeSlot } from "@/server/core/slots";
import { ownTherapist } from "@/server/core/therapists";

let db: Db;
let close: () => Promise<void>;
let docId: string;
let otherId: string;
let topicId: string;
const day = addDays(indiaToday(), 3);
const at = (date: string, time: string) => new Date(`${date}T${time}:00+05:30`).toISOString();
const code = (c: string) => expect.objectContaining({ code: c });
const profile = {
  title: "Test", qualifications: "Test", bio: "Test", languages: ["English"], sessionMinutes: 50,
  feeClinicPaise: 11_100, feeOnlinePaise: 10_100, isDemo: true, published: true,
};
const open = async (therapistId: string) =>
  (await db.select().from(slot).where(sql`${slot.therapistId} = ${therapistId} and ${slot.removedAt} is null`).orderBy(slot.startsAt));
const add = async (therapistId: string, ...startTimes: string[]) => {
  await createSlots("desk", { therapistId, format: "clinic", date: day, startTimes });
  return open(therapistId);
};
const book = async (slotId: string, patientId: string, status: "confirmed" | "cancelled" = "confirmed") =>
  (await db.insert(booking).values({ reference: `TP-${slotId.slice(0, 13)}`, patientId, slotId, topicId, status, patientCity: "Pune" }).returning())[0];

beforeAll(async () => {
  ({ db, close } = await createTestDb());
  holder.db = db;
});
afterAll(() => close());

beforeEach(async () => {
  vi.stubEnv("ONLINE_BOOKING_ENABLED", "true");
  await db.execute(sql`truncate "user", therapist, topic cascade`);
  await db.insert(user).values([
    { id: "ann", email: "ann@example.com", name: "" },
    { id: "desk", email: "desk@example.com", name: "", role: "coordinator" },
    { id: "doc", email: "doc@example.com", name: "", role: "clinician" },
  ]);
  await db.insert(patientProfile).values({ userId: "ann", fullName: "Ann Example", phone: "+919800000001" });
  const made = await db.insert(therapist).values([
    { ...profile, slug: "doc", name: "Doc", userId: "doc" }, { ...profile, slug: "other", name: "Other" },
  ]).returning();
  [docId, otherId] = made.map((t) => t.id);
  [{ id: topicId }] = await db.insert(topic).values({ slug: "worry", label: "Worry" }).returning();
});

describe("a therapist's own times", () => {
  it("finds the profile that belongs to a login, and refuses a login without one", async () => {
    expect((await ownTherapist("doc")).id).toBe(docId);
    await expect(ownTherapist("ann")).rejects.toEqual(code("NOT_ALLOWED"));
  });

  it("repeats a time every week, or saves none of them", async () => {
    await createSlots("desk", { therapistId: docId, format: "clinic", date: day, startTimes: ["18:00", "19:15"], weeks: 4 });
    const made = await open(docId);
    expect(made).toHaveLength(8);
    expect(made[7].startsAt.toISOString()).toBe(at(addDays(day, 21), "19:15"));
    await expect(createSlots("desk", { therapistId: docId, format: "clinic", date: addDays(day, -7 + 7 * 3), startTimes: ["18:30"], weeks: 4 })).rejects.toEqual(code("SLOT_OVERLAP"));
    await expect(createSlots("desk", { therapistId: docId, format: "clinic", date: day, startTimes: ["08:00"], weeks: 13 })).rejects.toEqual(code("INVALID_INPUT"));
    expect(await open(docId)).toHaveLength(8);
  });

  it("moves an open time, and refuses one that is too close, past or booked", async () => {
    const [first, second] = await add(docId, "18:00", "20:00");
    await changeSlot("doc", { slotId: first.id, date: day, time: "17:30" }, docId);
    expect((await open(docId)).map((s) => s.startsAt.toISOString())).toEqual([at(day, "17:30"), at(day, "20:00")]);
    const [moved] = await open(docId);
    await expect(changeSlot("doc", { slotId: moved.id, date: day, time: "19:30" }, docId)).rejects.toEqual(code("SLOT_OVERLAP"));
    await expect(changeSlot("doc", { slotId: moved.id, date: addDays(indiaToday(), -1), time: "10:00" }, docId)).rejects.toEqual(code("INVALID_INPUT"));
    await book(second.id, "ann");
    await expect(changeSlot("doc", { slotId: second.id, date: day, time: "21:30" }, docId)).rejects.toEqual(code("WRONG_STATE"));
    await expect(removeSlot("doc", second.id, docId)).rejects.toEqual(code("WRONG_STATE"));
    expect((await open(docId)).map((s) => s.id)).toEqual([moved.id, second.id]);
  });

  it("keeps the date of a cancelled booking when its old time moves", async () => {
    const [s] = await add(docId, "18:00");
    const old = await book(s.id, "ann", "cancelled");
    await changeSlot("doc", { slotId: s.id, date: addDays(day, 1), time: "18:00" }, docId);
    const [kept] = await db.select({ startsAt: slot.startsAt }).from(booking).innerJoin(slot, eq(slot.id, booking.slotId)).where(eq(booking.id, old.id));
    expect(kept.startsAt.toISOString()).toBe(at(day, "18:00"));
  });

  it("never touches another therapist's time", async () => {
    const [theirs] = await add(otherId, "18:00");
    await expect(changeSlot("doc", { slotId: theirs.id, date: day, time: "19:30" }, docId)).rejects.toEqual(code("NOT_FOUND"));
    await expect(removeSlot("doc", theirs.id, docId)).rejects.toEqual(code("NOT_FOUND"));
    expect((await open(otherId))[0].id).toBe(theirs.id);
  });
});

describe("the schedule", () => {
  it("names the patient only when asked, records the admin's view, and keeps to one therapist", async () => {
    const [mine] = await add(docId, "18:00");
    await add(otherId, "18:00");
    const b = await book(mine.id, "ann");
    const dates = { from: day, to: day };
    expect(JSON.stringify(await staffSlots(dates))).not.toContain("Ann");
    expect(await db.select().from(accessLog)).toHaveLength(0);
    const seen = await staffSlots(dates, { therapistId: docId, names: true, actorId: "desk" });
    expect(seen).toMatchObject([{ id: mine.id, session: { bookingId: b.id, patientName: "Ann Example" } }]);
    expect(JSON.stringify(seen)).not.toMatch(/Worry|98000|Pune/);
    expect(await db.select().from(accessLog)).toMatchObject([{ actorId: "desk", action: "bookings_listed" }]);
  });
});

describe("a patient's profile", () => {
  it("saves a name and an Indian mobile number, for a new patient too", async () => {
    await saveDetails("ann", { fullName: "  Ann New ", phone: "98765 43210" });
    await db.insert(user).values({ id: "new", email: "new@example.com", name: "" });
    await saveDetails("new", { fullName: "New Person", phone: "09876543211" });
    expect(await db.select().from(patientProfile).orderBy(patientProfile.userId)).toMatchObject([
      { userId: "ann", fullName: "Ann New", phone: "+919876543210" }, { userId: "new", fullName: "New Person", phone: "+919876543211" },
    ]);
    await expect(saveDetails("ann", { fullName: " ", phone: "12" })).rejects.toMatchObject({ fields: { fullName: expect.any(String), phone: expect.any(String) } });
    expect(formatPhone("+919876543210")).toBe("+91 98765 43210");
  });

  it("sorts sessions into now, coming up and past, and knows when that changes", () => {
    const noon = Date.parse("2030-01-10T06:30:00Z");
    const session = (id: string, minutes: number, extra: Partial<PatientBookingDto> = {}) => ({
      id, status: "confirmed", startsAt: new Date(noon + minutes * 60_000).toISOString(), endsAt: new Date(noon + (minutes + 50) * 60_000).toISOString(),
      holdExpiresAt: null, payment: null, ...extra,
    }) as PatientBookingDto;
    const paid = (status: string) => ({ payment: { amountPaise: 1, status, paidAt: null } }) as Partial<PatientBookingDto>;
    const all = [
      session("later", 500), session("held", 300, { status: "held", holdExpiresAt: new Date(noon + 120_000).toISOString() }), session("next", 200),
      session("soon", 15), session("off", 10, { status: "cancelled" }), session("on", -30), session("over", -50), session("old", -900, { status: "completed" }),
      session("unpaid", -1000, { status: "expired", ...paid("created") }), session("late-money", -1100, { status: "expired", ...paid("refunded") }),
    ];
    const { now, upcoming, past, changesAt } = sortSessions(all, noon);
    const ids = (list: PatientBookingDto[]) => list.map((b) => b.id);
    expect(ids(now)).toEqual(["on", "soon"]);
    expect(ids(upcoming)).toEqual(["next", "held", "later"]);
    expect(ids(past)).toEqual(["off", "over", "old", "late-money"]);
    expect(changesAt).toBe(noon + 120_000);
    expect(sortSessions([], noon).changesAt).toBeNull();
  });
});

describe("a booking made by the clinic", () => {
  const call = { fullName: "Cara Caller", phone: "98765 43210", email: " Cara@Example.com ", agreed: true };

  it("is confirmed without a payment, and the patient finds it with their own email", async () => {
    const [s] = await add(docId, "18:00");
    const { bookingId, patientName } = await bookForPatient("desk", { slotId: s.id, ...call });
    expect(patientName).toBe("Cara Caller");
    const [cara] = await db.select().from(user).where(eq(user.email, "cara@example.com"));
    expect(cara.role).toBe("patient");
    expect(await patientBookings(cara.id)).toMatchObject([{ id: bookingId, status: "confirmed", payment: null, canCancel: true }]);
    expect(await db.select().from(emailJob)).toMatchObject([{ bookingId, kind: "confirmed" }]);
    expect(await cancelBooking({ id: "desk", role: "coordinator" }, bookingId)).toEqual({ refundPaise: 0 });
  });

  it("keeps the name of someone who booked before, and refuses taken times, clashes and wrong people", async () => {
    const [first, second] = await add(docId, "18:00", "20:00");
    const [same] = await add(otherId, "18:00");
    expect((await bookForPatient("desk", { slotId: first.id, ...call, email: "ann@example.com" })).patientName).toBe("Ann Example");
    await expect(bookForPatient("desk", { slotId: first.id, ...call })).rejects.toEqual(code("SLOT_TAKEN"));
    await expect(bookForPatient("desk", { slotId: same.id, ...call, email: "ann@example.com" })).rejects.toEqual(code("BOOKING_CLASH"));
    await expect(bookForPatient("desk", { slotId: second.id, ...call, email: "doc@example.com" })).rejects.toMatchObject({ fields: { email: expect.any(String) } });
    await expect(bookForPatient("desk", { slotId: second.id, ...call, agreed: false, email: "no" })).rejects.toMatchObject({ fields: { agreed: expect.any(String), email: expect.any(String) } });
    expect(await db.select().from(booking)).toHaveLength(1);
  });
});

describe("video or audio only", () => {
  const online = async (startsAt: Date) => {
    const endsAt = new Date(startsAt.getTime() + 3_000_000);
    return (await db.insert(slot).values({ therapistId: docId, format: "online", startsAt, endsAt, blockedUntil: endsAt }).returning())[0];
  };

  it("is changed by the patient or the clinic, shown to the therapist, and recorded once", async () => {
    const b = await book((await online(new Date(at(day, "18:00")))).id, "ann");
    await setMeetingUrl("desk", b.id, "https://meet.example.com/a");
    const shown = async () => [(await patientBookings("ann"))[0].audioOnly, (await clinicianSession("doc", b.id))?.audioOnly];
    expect(await shown()).toEqual([false, false]);
    await setAudioOnly({ id: "ann", role: "patient" }, b.id, true);
    await setAudioOnly({ id: "ann", role: "patient" }, b.id, true);
    expect(await shown()).toEqual([true, true]);
    await setAudioOnly({ id: "desk", role: "coordinator" }, b.id, false);
    expect(await shown()).toEqual([false, false]);
    const events = await db.select().from(bookingEvent).where(eq(bookingEvent.bookingId, b.id));
    expect(events.map((e) => [e.kind, e.actorId]).filter(([kind]) => String(kind).endsWith("_chosen"))).toEqual([["audio_chosen", "ann"], ["video_chosen", "desk"]]);
    expect((await db.select().from(booking).where(eq(booking.id, b.id)))[0].meetingUrl).toBe("https://meet.example.com/a");
  });

  it("is refused for someone else's session, at the clinic, after the end and once cancelled", async () => {
    await db.insert(user).values({ id: "eve", email: "eve@example.com", name: "" });
    const later = await book((await online(new Date(at(day, "18:00")))).id, "ann");
    const over = await book((await online(new Date(Date.now() - 7_200_000))).id, "ann");
    const off = await book((await online(new Date(at(day, "20:00")))).id, "ann", "cancelled");
    const [room] = await add(otherId, "12:00");
    const visit = await book(room.id, "ann");
    const ann = { id: "ann", role: "patient" } as const;
    await expect(setAudioOnly({ id: "eve", role: "patient" }, later.id, true)).rejects.toEqual(code("NOT_FOUND"));
    for (const b of [over, off, visit]) await expect(setAudioOnly(ann, b.id, true)).rejects.toEqual(code("WRONG_STATE"));
    expect((await db.select().from(booking)).some((b) => b.audioOnly)).toBe(false);
  });

  it("is kept when the clinic books an online time for a caller, never for a visit", async () => {
    const caller = { fullName: "Cara Caller", phone: "98765 43210", agreed: true, audioOnly: true };
    const [room] = await add(otherId, "12:00");
    const { bookingId } = await bookForPatient("desk", { slotId: (await online(new Date(at(day, "18:00")))).id, email: "cara@example.com", ...caller });
    const visit = await bookForPatient("desk", { slotId: room.id, email: "dev@example.com", ...caller });
    const rows = await db.select().from(booking);
    expect(rows.find((b) => b.id === bookingId)?.audioOnly).toBe(true);
    expect(rows.find((b) => b.id === visit.bookingId)?.audioOnly).toBe(false);
  });
});

describe("small details", () => {
  it("shows each therapist's first open time, never a booked one", async () => {
    const [first, second] = await add(docId, "18:00", "20:00");
    const free = async () => (await bookingOptions()).therapists.map((t) => [t.slug, t.nextFree]);
    expect(await free()).toEqual([["doc", first.startsAt.toISOString()], ["other", null]]);
    await book(first.id, "ann");
    expect(await free()).toEqual([["doc", second.startsAt.toISOString()], ["other", null]]);
    await db.update(therapist).set({ feeClinicPaise: null }).where(eq(therapist.id, docId));
    expect(await free()).toEqual([["doc", null], ["other", null]]);
  });

  it("lets a therapist add the link of their own session only", async () => {
    const made = await db.insert(slot).values([docId, otherId].map((therapistId, i) => ({
      therapistId, format: "online" as const, startsAt: new Date(at(day, `1${i}:00`)), endsAt: new Date(at(day, `1${i}:50`)), blockedUntil: new Date(at(day, `1${i}:55`)),
    }))).returning();
    const [mine, theirs] = [await book(made[0].id, "ann"), await book(made[1].id, "ann")];
    await setMeetingUrl("doc", mine.id, "https://meet.example.com/a", docId);
    await expect(setMeetingUrl("doc", theirs.id, "https://meet.example.com/b", docId)).rejects.toEqual(code("NOT_FOUND"));
    expect((await db.select().from(booking).where(eq(booking.id, mine.id)))[0].meetingUrl).toBe("https://meet.example.com/a");
  });

  it("counts a patient's earlier sessions with the same therapist", async () => {
    const past = async (daysAgo: number, therapistId: string, status: "completed" | "no_show") => {
      const startsAt = new Date(Date.now() - daysAgo * 86_400_000);
      const endsAt = new Date(startsAt.getTime() + 3_000_000);
      const [s] = await db.insert(slot).values({ therapistId, format: "clinic", startsAt, endsAt, blockedUntil: endsAt }).returning();
      await db.update(booking).set({ status }).where(eq(booking.id, (await book(s.id, "ann")).id));
      return startsAt.toISOString();
    };
    await past(20, docId, "completed");
    const last = await past(10, docId, "completed");
    await past(5, docId, "no_show");
    await past(3, otherId, "completed");
    const b = await book((await add(docId, "18:00")).at(-1)!.id, "ann");
    expect((await clinicianSession("doc", b.id))!.earlier).toEqual({ count: 2, last });
  });

  it("writes a calendar entry that tells other people nothing", () => {
    const entry = calendarEntry(
      { id: "x", reference: "TP-ABC", startsAt: "2030-01-10T12:30:00.000Z", endsAt: "2030-01-10T13:20:00.000Z", format: "clinic" },
      "Flat no. 26, Pocket 7; Sector 12 Dwarka, New Delhi, Delhi 110078", "https://example.com/account", "2030-01-01T00:00:00.000Z",
    );
    expect(entry).toContain("DTSTART:20300110T123000Z\r\nDTEND:20300110T132000Z\r\nSUMMARY:Appointment\r\n");
    expect(entry.replace(/\r\n /g, "")).toContain("LOCATION:Flat no. 26\\, Pocket 7\\; Sector 12 Dwarka\\, New Delhi\\, Delhi 110078");
    expect(entry.split("\r\n").every((line) => line.length <= 75)).toBe(true);
    expect(entry).not.toMatch(/therap|session|mental/i);
  });
});

describe("cleaning up after old tests", () => {
  it("removes only what tests made, and hides a test profile that someone else has booked", async () => {
    await db.insert(user).values([
      { id: "t1", email: "e2e-0123abcd-patient@example.com", name: "" }, { id: "t2", email: "e2e-0123abcd-clinician@example.com", name: "", role: "clinician" },
      { id: "real", email: "e2e-someone@example.com", name: "" },
    ]);
    const [gone, used] = await db.insert(therapist).values([
      { ...profile, slug: "e2e-0123abcd-main", name: "Test Main", userId: "t2" }, { ...profile, slug: "e2e-0123abcd-other", name: "Test Other" },
      { ...profile, slug: "e2e-books", name: "Not from a test" },
    ]).returning();
    const [a] = await add(gone.id, "18:00");
    const [b] = await add(used.id, "18:00", "20:00");
    const [mine] = await add(docId, "18:00", "20:00");
    await book(a.id, "t1");
    const theirs = await book(b.id, "ann");
    const own = await book(mine.id, "ann");
    expect(await cleanTests(db)).toEqual({ profiles: 1, people: 2, bookings: 1, hidden: 1 });
    expect((await db.select().from(booking)).map((x) => x.id).sort()).toEqual([theirs.id, own.id].sort());
    expect((await db.select().from(therapist).orderBy(therapist.slug)).map((t) => [t.slug, t.published])).toEqual([
      ["doc", true], ["e2e-0123abcd-other", false], ["e2e-books", true], ["other", true],
    ]);
    expect((await db.select().from(user)).map((u) => u.id).sort()).toEqual(["ann", "desk", "doc", "real"]);
    expect(await open(docId)).toHaveLength(2);
    expect(await cleanTests(db)).toEqual({ profiles: 0, people: 0, bookings: 0, hidden: 1 });
  });
});
