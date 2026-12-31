import { createHmac } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "@/db";
import {
  accessLog, booking, consent, emailJob, intake, payment, slot, therapist, therapistTopic, topic, user,
} from "@/db/schema";
import type { StartBookingInput } from "@/lib/contracts";
import { secureAddress } from "@/db/connection";
import { addDays, indiaToday } from "@/lib/dates";
import { createTestDb } from "./setup-db";

const holder = vi.hoisted(() => ({ db: undefined as unknown }));
vi.mock("@/db", () => ({ getDb: () => holder.db }));

import * as bookings from "@/server/core/bookings";
import { bookingEmail, sendLoginCode, sendQueuedEmails } from "@/server/core/email";
import { toFailure } from "@/server/core/errors";
import { withinLimit } from "@/server/core/limits";
import { confirmPayment, processRefunds, reconcilePayments, settle } from "@/server/core/payments";
import * as reads from "@/server/core/reads";
import { createSlots, openSlots, removeSlot } from "@/server/core/slots";
import { POST as webhook } from "@/app/api/webhooks/razorpay/route";
import { GET as cron } from "@/app/api/cron/daily/route";

vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()), after: () => undefined,
}));

let db: Db;
let close: () => Promise<void>;
const HOUR = 3_600_000;
const ann = { id: "ann", email: "ann@example.com" };
const ben = { id: "ben", email: "ben@example.com" };
const desk = { id: "desk", role: "coordinator" as const };
const asPatient = (p: { id: string }) => ({ id: p.id, role: "patient" as const });
let docId: string;

beforeAll(async () => {
  ({ db, close } = await createTestDb());
  holder.db = db;
});
afterAll(() => close());

beforeEach(async () => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.stubEnv("PAYMENTS_MODE", "mock");
  vi.stubEnv("ONLINE_BOOKING_ENABLED", "true");
  vi.stubEnv("RESEND_API_KEY", "");
  vi.stubEnv("VERCEL", "");
  vi.stubEnv("HOSTED", "");
  vi.spyOn(console, "info").mockImplementation(() => undefined);
  await db.execute(sql`truncate "user", therapist, topic, usage_counter cascade`);
  await db.insert(user).values([
    { ...ann, name: "" }, { ...ben, name: "" },
    { id: "desk", email: "desk@example.com", name: "", role: "coordinator" },
    { id: "doc", email: "doc@example.com", name: "", role: "clinician" },
    { id: "doc2", email: "doc2@example.com", name: "", role: "clinician" },
  ]);
  const base = {
    title: "Test", qualifications: "Test", bio: "Test", languages: ["English"], sessionMinutes: 50,
    feeClinicPaise: 11_100, feeOnlinePaise: 10_100, isDemo: true, published: true,
  };
  const [doc] = await db.insert(therapist).values([
    { ...base, slug: "doc", name: "Doc", userId: "doc" },
    { ...base, slug: "doc2", name: "Doc Two", userId: "doc2" },
    { ...base, slug: "hidden", name: "Hidden", published: false },
  ]).returning();
  docId = doc.id;
  const [t] = await db.insert(topic).values({ slug: "worry", label: "Worry" }).returning();
  await db.insert(topic).values({ slug: "other", label: "Other" });
  await db.insert(therapistTopic).values({ therapistId: docId, topicId: t.id });
});

/** The fee that the page shows for each time. */
const shownFee = new Map<string, number>();
async function addSlot(hoursAhead: number, format: "clinic" | "online" = "clinic", therapistId = docId) {
  const startsAt = new Date(Date.now() + hoursAhead * HOUR);
  const endsAt = new Date(startsAt.getTime() + 50 * 60_000);
  const [s] = await db.insert(slot).values({
    therapistId, format, startsAt, endsAt, blockedUntil: new Date(endsAt.getTime() + 15 * 60_000),
  }).returning();
  shownFee.set(s.id, format === "online" ? 10_100 : 11_100);
  return s.id;
}
const details = (slotId: string, extra: Partial<StartBookingInput> = {}): StartBookingInput => ({
  slotId, topicSlugs: ["worry"], fullName: "Test Person", phone: "98765 43210",
  isAdult: true, isInIndia: true, feePaise: shownFee.get(slotId) ?? 11_100,
  consents: { privacy: true, treatment: true, telehealth: true }, ...extra,
});
const payFor = (c: { bookingId: string; orderId: string }, patient = ann) =>
  confirmPayment(patient.id, {
    bookingId: c.bookingId, orderId: c.orderId,
    paymentId: c.orderId.replace("mock_order_", "mock_pay_"), signature: "mock",
  });
async function booked(slotId: string, patient = ann) {
  const c = await bookings.startBooking(patient, details(slotId));
  await payFor(c, patient);
  return c;
}
const code = (c: string) => expect.objectContaining({ code: c });
const bookingRow = async (id: string) => (await db.select().from(booking).where(eq(booking.id, id)))[0];
const paymentRow = async (id: string) => (await db.select().from(payment).where(eq(payment.bookingId, id)))[0];
const runOut = (id: string) =>
  db.update(booking).set({ holdExpiresAt: new Date(Date.now() - 1000) }).where(eq(booking.id, id));

describe("public data", () => {
  it("lists published therapists only and hides online fees when online is off", async () => {
    expect((await reads.bookingOptions()).therapists.map((t) => t.slug)).toEqual(["doc", "doc2"]);
    vi.stubEnv("ONLINE_BOOKING_ENABLED", "false");
    const off = await reads.bookingOptions();
    expect(off.onlineEnabled).toBe(false);
    expect(off.therapists[0].feeOnlinePaise).toBeNull();
  });

  it("offers only open slots, and none for unknown or hidden therapists", async () => {
    const soon = await addSlot(1);
    const taken = await addSlot(30);
    const free = await addSlot(40);
    const online = await addSlot(50, "online");
    await booked(taken);
    const ids = (await openSlots("doc"))!.map((s) => s.id);
    expect(ids).toEqual([free, online]);
    expect(ids).not.toContain(soon);
    vi.stubEnv("ONLINE_BOOKING_ENABLED", "false");
    expect((await openSlots("doc"))!.map((s) => s.id)).toEqual([free]);
    expect(await openSlots("hidden")).toBeNull();
    expect(await openSlots("nobody")).toBeNull();
  });

  it("lets patients book and move up to 2 weeks ahead, and the clinic further", async () => {
    const on = async (days: number, time: string) => {
      const startsAt = new Date(`${addDays(indiaToday(), days)}T${time}:00+05:30`);
      return addSlot((startsAt.getTime() - Date.now()) / HOUR);
    };
    const near = await on(3, "18:00");
    const last = await on(14, "23:00");
    const beyond = await on(15, "00:15");
    const far = await on(40, "18:00");
    expect((await openSlots("doc"))!.map((s) => s.id)).toEqual([near, last]);
    await expect(bookings.startBooking(ann, details(beyond))).rejects.toMatchObject({ code: "SLOT_TAKEN" });
    const { bookingId: b } = await booked(near);
    await expect(bookings.rescheduleBooking(asPatient(ann), b, beyond)).rejects.toMatchObject({ code: "SLOT_TAKEN" });
    await bookings.rescheduleBooking(asPatient(ann), b, last);
    // The clinic moves it further ahead. It stays valid, and the patient still sees it and can move it back.
    await bookings.rescheduleBooking(desk, b, far);
    expect((await reads.patientBookings("ann"))[0]).toMatchObject({ id: b, status: "confirmed", canReschedule: true });
    await bookings.rescheduleBooking(asPatient(ann), b, near);
  });
});

describe("booking", () => {
  it("holds, then confirms after payment, and stores consent", async () => {
    const c = await bookings.startBooking(ann, details(await addSlot(48, "online")));
    expect(c).toMatchObject({ amountPaise: 10_100, provider: "mock", prefill: { contact: "+919876543210" } });
    expect((await bookingRow(c.bookingId)).status).toBe("held");
    expect(await payFor(c)).toEqual({ bookingId: c.bookingId, status: "confirmed" });
    expect((await db.select().from(consent)).map((x) => x.kind).sort()).toEqual(["privacy", "telehealth", "treatment"]);
    expect(await payFor(c)).toMatchObject({ status: "confirmed" }); // pressing twice is harmless
    expect(await db.select().from(emailJob)).toHaveLength(1);
  });

  it("never charges another fee than the one that was shown", async () => {
    const slotId = await addSlot(48);
    await db.update(therapist).set({ feeClinicPaise: 15_000 }).where(eq(therapist.id, docId));
    try {
      await expect(bookings.startBooking(ann, details(slotId))).rejects.toEqual(expect.objectContaining({ code: "FEE_CHANGED", fields: { feePaise: "15000" } }));
      expect(await db.select().from(booking)).toHaveLength(0);
      const c = await bookings.startBooking(ann, details(slotId, { feePaise: 15_000 }));
      expect(c.amountPaise).toBe(15_000);
      // The fee goes down again while the time is kept: the payment that was started keeps its own fee.
      await db.update(therapist).set({ feeClinicPaise: 11_100 }).where(eq(therapist.id, docId));
      await expect(bookings.startBooking(ann, details(slotId))).rejects.toEqual(expect.objectContaining({ code: "FEE_CHANGED", fields: { feePaise: "15000" } }));
      expect(await bookings.startBooking(ann, details(slotId, { feePaise: 15_000 }))).toMatchObject({ bookingId: c.bookingId, amountPaise: 15_000 });
      await expect(bookings.startBooking(ann, details(slotId, { feePaise: undefined }))).rejects.toEqual(code("INVALID_INPUT"));
    } finally {
      await db.update(therapist).set({ feeClinicPaise: 11_100 }).where(eq(therapist.id, docId));
    }
  });

  it("gives a slot to exactly one of many simultaneous patients", async () => {
    const slotId = await addSlot(48);
    const people = Array.from({ length: 8 }, (_, i) => ({ id: `p${i}`, email: `p${i}@example.com` }));
    await db.insert(user).values(people.map((p) => ({ ...p, name: "" })));
    const results = await Promise.allSettled(people.map((p) => bookings.startBooking(p, details(slotId))));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    for (const r of results) if (r.status === "rejected") expect(r.reason).toEqual(code("SLOT_TAKEN"));
  });

  it("the database itself refuses a second active booking", async () => {
    const slotId = await addSlot(48);
    const { bookingId } = await booked(slotId);
    const { topicId } = await bookingRow(bookingId);
    await expect(db.insert(booking).values({
      reference: "X", patientId: ben.id, slotId, topicId, patientCity: "Delhi", status: "confirmed",
    })).rejects.toThrow();
  });

  it("continues the same booking when the patient starts again, even twice at once", async () => {
    const slotId = await addSlot(48);
    const [a, b] = await Promise.all([
      bookings.startBooking(ann, details(slotId)), bookings.startBooking(ann, details(slotId)),
    ]);
    expect(a.bookingId).toBe(b.bookingId);
    expect(a.orderId).toBe(b.orderId);
  });

  it("releases the first hold when the patient picks another time", async () => {
    const first = await bookings.startBooking(ann, details(await addSlot(48)));
    await bookings.startBooking(ann, details(await addSlot(72)));
    expect((await bookingRow(first.bookingId)).status).toBe("expired");
  });

  it("gives an unpaid slot to the next patient and refunds a late payment", async () => {
    const slotId = await addSlot(48);
    const late = await bookings.startBooking(ann, details(slotId));
    await runOut(late.bookingId);
    await booked(slotId, ben);
    await expect(payFor(late)).rejects.toEqual(code("SLOT_TAKEN"));
    expect((await paymentRow(late.bookingId)).status).toBe("refunded");
  });

  it("still confirms a late payment when nobody took the slot", async () => {
    const c = await bookings.startBooking(ann, details(await addSlot(48)));
    await runOut(c.bookingId);
    await bookings.expireOldHolds();
    expect(await payFor(c)).toMatchObject({ status: "confirmed" });
  });

  it("refuses bad input, missing consent and wrong topics", async () => {
    const slotId = await addSlot(48, "online");
    const bad = (extra: object) =>
      bookings.startBooking(ann, details(slotId, extra as Partial<StartBookingInput>));
    const consents = { privacy: true, treatment: true, telehealth: true };
    await expect(bad({ isInIndia: false })).rejects.toEqual(code("INVALID_INPUT"));
    await expect(bad({ isAdult: false })).rejects.toEqual(code("INVALID_INPUT"));
    await expect(bad({ phone: "12345" })).rejects.toMatchObject({ fields: { phone: expect.any(String) } });
    await expect(bad({ consents: { ...consents, privacy: false } })).rejects.toEqual(code("INVALID_INPUT"));
    await expect(bad({ consents: { ...consents, telehealth: false } })).rejects.toEqual(code("INVALID_INPUT"));
    await expect(bad({ topicSlugs: ["other"] })).rejects.toEqual(code("INVALID_INPUT"));
    await expect(bookings.startBooking(ann, details(await addSlot(1)))).rejects.toEqual(code("SLOT_TAKEN"));
    expect(await db.select().from(booking)).toHaveLength(0);
  });

  it("stops one patient having two sessions at the same time", async () => {
    await booked(await addSlot(48));
    const [other] = await db.select().from(therapist).where(eq(therapist.slug, "doc2"));
    const [t] = await db.select().from(topic).where(eq(topic.slug, "worry"));
    await db.insert(therapistTopic).values({ therapistId: other.id, topicId: t.id });
    const clash = await addSlot(48.25, "clinic", other.id);
    await expect(bookings.startBooking(ann, details(clash))).rejects.toEqual(code("BOOKING_CLASH"));
  });

  it("refuses a forged payment and somebody else's booking", async () => {
    const c = await bookings.startBooking(ann, details(await addSlot(48)));
    const good = { bookingId: c.bookingId, orderId: c.orderId, paymentId: "mock_pay_x", signature: "mock" };
    await expect(confirmPayment(ann.id, good)).rejects.toEqual(code("PAYMENT_NOT_VERIFIED"));
    await expect(payFor(c, ben)).rejects.toEqual(code("NOT_FOUND"));
    expect((await bookingRow(c.bookingId)).status).toBe("held");
  });
});

describe("paying later for a held time", () => {
  it("continues the same payment, for the owner and only while the time is held", async () => {
    const c = await bookings.startBooking(ann, details(await addSlot(48)));
    const again = await bookings.resumePayment(ann, c.bookingId);
    expect(again).toEqual(c);
    await expect(bookings.resumePayment(ben, c.bookingId)).rejects.toEqual(code("NOT_FOUND"));
    await runOut(c.bookingId);
    await expect(bookings.resumePayment(ann, c.bookingId)).rejects.toEqual(code("SLOT_TAKEN"));
    await payFor(c);
    await expect(bookings.resumePayment(ann, c.bookingId)).rejects.toEqual(code("WRONG_STATE"));
  });
});

describe("cancelling and moving", () => {
  it("refunds a patient who cancels in time and frees the slot", async () => {
    const slotId = await addSlot(48);
    const c = await booked(slotId);
    await expect(bookings.cancelBooking(asPatient(ben), c.bookingId)).rejects.toEqual(code("NOT_FOUND"));
    expect(await bookings.cancelBooking(asPatient(ann), c.bookingId)).toEqual({ refundPaise: 11_100 });
    expect((await paymentRow(c.bookingId)).status).toBe("refunded");
    expect((await openSlots("doc"))!.map((s) => s.id)).toEqual([slotId]);
    await expect(bookings.cancelBooking(asPatient(ann), c.bookingId)).rejects.toEqual(code("WRONG_STATE"));
  });

  it("past the cut-off only the coordinator can cancel, with or without a refund", async () => {
    const c = await booked(await addSlot(10));
    await expect(bookings.cancelBooking(asPatient(ann), c.bookingId)).rejects.toEqual(code("TOO_LATE"));
    expect(await bookings.cancelBooking(desk, c.bookingId, false)).toEqual({ refundPaise: 0 });
    expect((await paymentRow(c.bookingId)).status).toBe("paid");
  });

  it("moves a booking, clears the old link and limits self-service moves", async () => {
    const c = await booked(await addSlot(48, "online"));
    await bookings.setMeetingUrl("desk", c.bookingId, "https://video.example.com/one");
    const second = await addSlot(72, "online");
    await bookings.rescheduleBooking(asPatient(ann), c.bookingId, second);
    expect(await bookingRow(c.bookingId)).toMatchObject({ slotId: second, meetingUrl: null, selfReschedules: 1 });
    await bookings.rescheduleBooking(asPatient(ann), c.bookingId, await addSlot(96, "online"));
    const fourth = await addSlot(120, "online");
    await expect(bookings.rescheduleBooking(asPatient(ann), c.bookingId, fourth)).rejects.toEqual(code("LIMIT_REACHED"));
    await bookings.rescheduleBooking(desk, c.bookingId, fourth);
    await expect(bookings.rescheduleBooking(desk, c.bookingId, await addSlot(140))).rejects.toEqual(code("INVALID_INPUT"));
  });

  it("two patients moving to the same slot: one wins", async () => {
    const a = await booked(await addSlot(48));
    const b = await booked(await addSlot(52), ben);
    const target = await addSlot(72);
    const results = await Promise.allSettled([
      bookings.rescheduleBooking(asPatient(ann), a.bookingId, target),
      bookings.rescheduleBooking(asPatient(ben), b.bookingId, target),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(results.find((r) => r.status === "rejected")).toMatchObject({ reason: code("SLOT_TAKEN") });
  });
});

describe("who can see what", () => {
  const answers = { whatBringsYou: "PRIVATE-TEXT", emergencyContactName: "Test", emergencyContactPhone: "9876543210" };
  const all = () => {
    const day = (h: number) => new Date(Date.now() + h * HOUR).toISOString().slice(0, 10);
    return { from: day(-24), to: day(240) };
  };

  it("intake reaches the assigned clinician only, and each view is logged", async () => {
    const c = await booked(await addSlot(48));
    await expect(bookings.submitIntake(ben.id, c.bookingId, answers)).rejects.toEqual(code("NOT_FOUND"));
    await bookings.submitIntake(ann.id, c.bookingId, answers);
    expect((await reads.clinicianSession("doc", c.bookingId))!.intake!.whatBringsYou).toBe("PRIVATE-TEXT");
    expect(await db.select().from(accessLog)).toHaveLength(1);
    expect(await reads.clinicianSession("doc2", c.bookingId)).toBeNull();
    expect(await reads.clinicianSchedule("doc2", all())).toEqual([]);
    expect(await reads.clinicianSchedule("doc", all())).toHaveLength(1);
    const list = await reads.coordinatorBookings("desk", all());
    expect(list[0]).toMatchObject({ patientName: "Test Person", intakeSubmitted: true });
    expect(JSON.stringify(list)).not.toMatch(/PRIVATE-TEXT|worry/i);
    await bookings.cancelBooking(desk, c.bookingId);
    expect(await reads.clinicianSession("doc", c.bookingId)).toBeNull();
  });

  it("answers sent a second time replace only what was written", async () => {
    const c = await booked(await addSlot(48));
    const empty = { whatBringsYou: "", goals: " ", previousSupport: "", emergencyContactName: "", emergencyContactPhone: "" };
    await expect(bookings.submitIntake(ann.id, c.bookingId, empty)).rejects.toEqual(code("INVALID_INPUT"));
    await bookings.submitIntake(ann.id, c.bookingId, answers);
    const before = (await reads.clinicianSession("doc", c.bookingId))!.intake!;
    await bookings.submitIntake(ann.id, c.bookingId, { ...empty, goals: "NEW-GOAL" });
    const { submittedAt, ...after } = (await reads.clinicianSession("doc", c.bookingId))!.intake!;
    expect(after).toEqual({ ...before, goals: "NEW-GOAL", submittedAt: undefined });
    expect(submittedAt).toBeTruthy();
    await expect(bookings.submitIntake(ann.id, c.bookingId, { ...empty, emergencyContactPhone: "12" })).rejects.toEqual(code("INVALID_INPUT"));
    await expect(bookings.submitIntake(ben.id, c.bookingId, answers)).rejects.toEqual(code("NOT_FOUND"));
  });

  it("the coordinator opens one booking of any date, and the view is logged", async () => {
    const c = await booked(await addSlot(48));
    await bookings.submitIntake(ann.id, c.bookingId, answers);
    const { slotId } = await bookingRow(c.bookingId);
    await db.update(slot).set({ startsAt: new Date(Date.now() - 200 * 24 * HOUR) }).where(eq(slot.id, slotId));
    const found = await reads.coordinatorBooking("desk", c.bookingId);
    expect(found).toMatchObject({ id: c.bookingId, patientName: "Test Person", topics: ["Worry"], ownWords: false });
    expect(JSON.stringify(found)).not.toMatch(/PRIVATE-TEXT/i);
    expect(await db.select().from(accessLog)).toMatchObject([{ actorId: "desk", bookingId: c.bookingId }]);
    expect(await reads.coordinatorBooking("desk", "not-an-id")).toBeNull();
    expect(await reads.coordinatorBooking("desk", crypto.randomUUID())).toBeNull();
  });

  it("patients see only their own bookings", async () => {
    const c = await booked(await addSlot(48));
    expect(await reads.patientBookings(ann.id)).toMatchObject([{ canCancel: true, canReschedule: true, canJoin: false }]);
    expect(await reads.patientBookings(ben.id)).toEqual([]);
    expect(await reads.patientBookings(ben.id, c.bookingId)).toEqual([]);
    expect(await reads.patientBookings(ann.id, "not-an-id")).toEqual([]);
  });

  it("opens the session link only near the start", async () => {
    const c = await booked(await addSlot(48, "online"));
    const join = () => bookings.joinSession(ann.id, { bookingId: c.bookingId, city: "Pune", isInIndia: true });
    await expect(join()).rejects.toEqual(code("TOO_EARLY"));
    const { slotId } = await bookingRow(c.bookingId);
    const startsAt = new Date(Date.now() + 5 * 60_000);
    await db.update(slot).set({
      startsAt, endsAt: new Date(startsAt.getTime() + HOUR), blockedUntil: new Date(startsAt.getTime() + HOUR),
    }).where(eq(slot.id, slotId));
    await expect(join()).rejects.toEqual(code("LINK_NOT_READY"));
    await expect(bookings.setMeetingUrl("desk", c.bookingId, "http://unsafe.example.com")).rejects.toEqual(code("INVALID_INPUT"));
    await bookings.setMeetingUrl("desk", c.bookingId, "https://video.example.com/two");
    expect(await join()).toEqual({ url: "https://video.example.com/two" });
    expect((await bookingRow(c.bookingId)).locationConfirmedAt).not.toBeNull();
    await expect(bookings.joinSession(ann.id, { bookingId: c.bookingId, city: "Dubai", isInIndia: false }))
      .rejects.toEqual(code("INVALID_INPUT"));
  });

  it("records attendance only after the start, by the right clinician", async () => {
    const c = await booked(await addSlot(48));
    const mark = (id: string) => bookings.recordOutcome({ id, role: "clinician" }, c.bookingId, "completed");
    await expect(mark("doc")).rejects.toEqual(code("WRONG_STATE"));
    const { slotId } = await bookingRow(c.bookingId);
    await db.update(slot).set({ startsAt: new Date(Date.now() - HOUR) }).where(eq(slot.id, slotId));
    await expect(mark("doc2")).rejects.toEqual(code("NOT_FOUND"));
    expect(await mark("doc")).toEqual({ status: "completed" });
  });

  it("never logs private values when saving fails", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const result = toFailure("test", new Error("insert failed, params: PRIVATE-TEXT"));
    expect(JSON.stringify([result, log.mock.calls])).not.toContain("PRIVATE-TEXT");
    log.mockRestore();
  });
});

describe("coordinator slots", () => {
  it("adds India-time slots, refuses overlaps as a whole, and protects booked ones", async () => {
    const date = new Date(Date.now() + 3 * 24 * HOUR).toISOString().slice(0, 10);
    const make = (startTimes: string[]) => createSlots("desk", { therapistId: docId, format: "clinic", date, startTimes });
    expect(await make(["19:00", "20:15"])).toEqual({ created: 2 });
    const open = (await openSlots("doc"))!;
    expect(open[0].startsAt).toBe(`${date}T13:30:00.000Z`);
    await expect(make(["17:00", "20:00"])).rejects.toEqual(code("SLOT_OVERLAP"));
    expect(await openSlots("doc")).toHaveLength(2);
    await expect(make(["25:00"])).rejects.toEqual(code("INVALID_INPUT"));
    await booked(open[0].id);
    await expect(removeSlot("desk", open[0].id)).rejects.toEqual(code("WRONG_STATE"));
    expect(await removeSlot("desk", open[1].id)).toEqual({ removed: true });
    expect(await make(["20:15"])).toEqual({ created: 1 });
  });
});

describe("Razorpay", () => {
  const remote = (over: object = {}) => ({
    id: "pay_1", order_id: "order_1", amount: 11_100, currency: "INR", status: "captured", amount_refunded: 0, ...over,
  });
  let answers: Record<string, unknown>;
  let calls: string[];

  beforeEach(() => {
    vi.stubEnv("PAYMENTS_MODE", "razorpay");
    vi.stubEnv("RAZORPAY_KEY_ID", "rzp_test_x");
    vi.stubEnv("RAZORPAY_KEY_SECRET", "secret");
    vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", "hook");
    calls = [];
    answers = { "POST /orders": { id: "order_1" }, "GET /payments/pay_1": remote() };
    vi.stubGlobal("fetch", async (url: string, init: { method: string }) => {
      const key = `${init.method} ${url.replace("https://api.razorpay.com/v1", "")}`;
      calls.push(key);
      return key in answers ? Response.json(answers[key]) : new Response("", { status: 500 });
    });
  });
  const sign = (text: string, secret: string) => createHmac("sha256", secret).update(text).digest("hex");
  const start = async () => bookings.startBooking(ann, details(await addSlot(48)));
  const fromBrowser = (bookingId: string) => confirmPayment(ann.id, {
    bookingId, orderId: "order_1", paymentId: "pay_1", signature: sign("order_1|pay_1", "secret"),
  });
  const hook = (event: string, secret = "hook") => {
    const body = JSON.stringify({ event, payload: { payment: { entity: { id: "pay_1", order_id: "order_1" } } } });
    return webhook(new Request("http://x/api/webhooks/razorpay", {
      method: "POST", body, headers: { "x-razorpay-signature": sign(body, secret) },
    }));
  };

  it("confirms a signed payment, collecting it when only authorised", async () => {
    const c = await start();
    answers["GET /payments/pay_1"] = remote({ status: "authorized" });
    answers["POST /payments/pay_1/capture"] = remote();
    expect(await fromBrowser(c.bookingId)).toMatchObject({ status: "confirmed" });
    expect(calls).toContain("POST /payments/pay_1/capture");
  });

  it("refuses a bad signature, wrong amount, wrong order and mock details", async () => {
    const c = await start();
    const input = { bookingId: c.bookingId, orderId: "order_1", paymentId: "pay_1" };
    await expect(confirmPayment(ann.id, { ...input, signature: "0".repeat(64) })).rejects.toEqual(code("PAYMENT_NOT_VERIFIED"));
    await expect(confirmPayment(ann.id, { ...input, signature: "mock" })).rejects.toEqual(code("PAYMENT_NOT_VERIFIED"));
    answers["GET /payments/pay_1"] = remote({ amount: 100 });
    await expect(fromBrowser(c.bookingId)).rejects.toEqual(code("PAYMENT_NOT_VERIFIED"));
    answers["GET /payments/pay_1"] = remote({ order_id: "order_2" });
    await expect(fromBrowser(c.bookingId)).rejects.toEqual(code("PAYMENT_NOT_VERIFIED"));
    expect((await bookingRow(c.bookingId)).status).toBe("held");
  });

  it("confirms from the webhook alone, and only with a real signature", async () => {
    const c = await start();
    expect((await hook("payment.captured", "wrong")).status).toBe(400);
    expect((await bookingRow(c.bookingId)).status).toBe("held");
    expect((await hook("payment.captured")).status).toBe(200);
    expect((await hook("order.paid")).status).toBe(200);
    expect((await bookingRow(c.bookingId)).status).toBe("confirmed");
    expect(await db.select().from(emailJob)).toHaveLength(1);
  });

  it("asks for a webhook retry when Razorpay does not answer", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await start();
    delete answers["GET /payments/pay_1"];
    expect((await hook("payment.captured")).status).toBe(500);
  });

  it("keeps a failed refund waiting, then sends it once", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const c = await start();
    await fromBrowser(c.bookingId);
    await bookings.cancelBooking(asPatient(ann), c.bookingId);
    expect((await paymentRow(c.bookingId)).status).toBe("refund_pending");
    answers["POST /payments/pay_1/refund"] = { id: "rfnd_1", status: "processed" };
    await processRefunds();
    expect(await paymentRow(c.bookingId)).toMatchObject({ status: "refunded", refundId: "rfnd_1" });
    const before = calls.length;
    await processRefunds();
    expect(calls).toHaveLength(before);
  });

  it("the daily job finds a payment nobody reported", async () => {
    const c = await start();
    await db.update(payment).set({ createdAt: new Date(Date.now() - HOUR) }).where(eq(payment.bookingId, c.bookingId));
    answers["GET /orders/order_1/payments"] = { items: [remote({ status: "failed" }), remote()] };
    await reconcilePayments();
    expect((await bookingRow(c.bookingId)).status).toBe("confirmed");
  });

  it("tells the patient to retry when no order can be made, and keeps the hold", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const slotId = await addSlot(48);
    delete answers["POST /orders"];
    await expect(bookings.startBooking(ann, details(slotId))).rejects.toEqual(code("PAYMENT_UNAVAILABLE"));
    answers["POST /orders"] = { id: "order_1" };
    expect(await bookings.startBooking(ann, details(slotId))).toMatchObject({ orderId: "order_1" });
  });

  it("refuses live keys unless switched on, and pretend payments on Vercel", async () => {
    const slotId = await addSlot(48);
    vi.stubEnv("RAZORPAY_KEY_ID", "rzp_live_x");
    await expect(bookings.startBooking(ann, details(slotId))).rejects.toThrow("PAYMENTS_LIVE");
    vi.stubEnv("PAYMENTS_MODE", "mock");
    vi.stubEnv("VERCEL", "1");
    await expect(bookings.startBooking(ann, details(slotId))).rejects.toThrow("local computer");
  });

  it("refuses pretend payments when HOSTED=true and VERCEL is not set", async () => {
    const slotId = await addSlot(48);
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("HOSTED", "true");
    vi.stubEnv("PAYMENTS_MODE", "mock");
    await expect(bookings.startBooking(ann, details(slotId))).rejects.toThrow("local computer");
  });

  it("allows demo payments on Vercel, but never on a real site", async () => {
    const slotId = await addSlot(48);
    vi.stubEnv("PAYMENTS_MODE", "demo");
    vi.stubEnv("VERCEL", "1");
    for (const name of ["PAYMENTS_LIVE", "SITE_INDEXABLE"]) {
      vi.stubEnv(name, "true");
      await expect(bookings.startBooking(ann, details(slotId))).rejects.toThrow("only for a test site");
      vi.stubEnv(name, "");
    }
    expect(await bookings.startBooking(ann, details(slotId))).toMatchObject({ provider: "mock", keyId: null });
  });
});

describe("emails, reminders and limits", () => {
  it("refuses a missing RESEND_API_KEY when HOSTED=true and VERCEL is not set", async () => {
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("HOSTED", "true");
    vi.stubEnv("RESEND_API_KEY", "");
    await expect(sendLoginCode(ann.email, "123456")).rejects.toThrow("RESEND_API_KEY is missing.");
  });

  it("sends once, and retries a failure later", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await booked(await addSlot(48));
    vi.stubEnv("RESEND_API_KEY", "key");
    let status = 500;
    const fetch = vi.fn(async () => new Response("{}", { status }));
    vi.stubGlobal("fetch", fetch);
    expect(await sendQueuedEmails()).toBe(0);
    await db.update(emailJob).set({ lastTriedAt: new Date(Date.now() - HOUR) });
    status = 200;
    const both = await Promise.all([sendQueuedEmails(), sendQueuedEmails()]);
    expect(both[0] + both[1]).toBe(1);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("keeps trying for days, waiting longer each time", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await booked(await addSlot(24 * 10));
    vi.stubEnv("RESEND_API_KEY", "key");
    const fetch = vi.fn(async () => new Response("{}", { status: 403 }));
    vi.stubGlobal("fetch", fetch);
    const later = (minutes: number) => db.update(emailJob).set({ lastTriedAt: new Date(Date.now() - minutes * 60_000) });
    await sendQueuedEmails();
    for (const [tooSoon, enough] of [[1, 3], [9, 11], [49, 51], [249, 251], [1249, 1251], [1439, 1441], [1439, 1441]]) {
      const tries = fetch.mock.calls.length;
      await later(tooSoon);
      await sendQueuedEmails();
      expect(fetch).toHaveBeenCalledTimes(tries);
      await later(enough);
      await sendQueuedEmails();
      expect(fetch).toHaveBeenCalledTimes(tries + 1);
    }
    await later(100_000);
    await sendQueuedEmails();
    expect(fetch).toHaveBeenCalledTimes(8);
  });

  it("never sends old news: nothing about a cancelled booking or a past session, except the cancellation", async () => {
    const kinds = async () => (await db.select().from(emailJob)).filter((j) => j.sentAt).map((j) => j.kind);
    const c = await booked(await addSlot(48));
    await bookings.cancelBooking(desk, c.bookingId);
    await sendQueuedEmails();
    expect(await kinds()).toEqual(["cancelled"]);
    const past = await booked(await addSlot(24), ben);
    await db.update(slot).set({ startsAt: new Date(Date.now() - HOUR) }).where(eq(slot.id, (await bookingRow(past.bookingId)).slotId));
    expect(await sendQueuedEmails()).toBe(0);
    expect(await kinds()).toEqual(["cancelled"]);
  });

  it("tells the patient about every new session link, also after moving back to the first time", async () => {
    const first = await addSlot(48, "online");
    const c = await booked(first);
    const ready = async () => (await db.select().from(emailJob).where(eq(emailJob.kind, "link_ready"))).length;
    await bookings.setMeetingUrl("desk", c.bookingId, "https://video.example.com/a");
    await bookings.setMeetingUrl("desk", c.bookingId, "https://video.example.com/a-corrected");
    expect(await ready()).toBe(1);
    await sendQueuedEmails();
    await bookings.rescheduleBooking(desk, c.bookingId, await addSlot(72, "online"));
    await bookings.rescheduleBooking(desk, c.bookingId, first);
    await bookings.setMeetingUrl("desk", c.bookingId, "https://video.example.com/b");
    expect(await ready()).toBe(2);
  });

  it("emails carry no topic, therapist or link", async () => {
    const c = await booked(await addSlot(48, "online"));
    await bookings.setMeetingUrl("desk", c.bookingId, "https://video.example.com/three");
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    info.mockClear();
    expect(await sendQueuedEmails()).toBe(2);
    expect(JSON.stringify(info.mock.calls)).not.toMatch(/worry|Doc|video\.example|therap/i);
    const mail = bookingEmail("reminder", { reference: "TP-1", startsAt: new Date("2027-01-01T13:30:00Z"), format: "clinic", audioOnly: false });
    expect(mail.text).toMatch(/7:00\s?pm/i);
  });

  it("the daily job needs its secret and reminds once", async () => {
    await booked(await addSlot(10));
    await booked(await addSlot(48), ben);
    vi.stubEnv("CRON_SECRET", "s3cret");
    const go = (token: string) => cron(new Request("http://x", { headers: { authorization: `Bearer ${token}` } }));
    expect((await go("nope")).status).toBe(401);
    expect(await (await go("s3cret")).json()).toEqual({ ok: true, failed: [] });
    await go("s3cret");
    expect(await db.select().from(emailJob).where(eq(emailJob.kind, "reminder"))).toHaveLength(1);
    vi.stubEnv("CRON_SECRET", "");
    expect((await go("")).status).toBe(401);
  });

  it("counts limits per person and starts again after the window", async () => {
    const use = () => withinLimit("t", "x", 2, 60);
    expect([await use(), await use(), await use()]).toEqual([true, true, false]);
    await db.execute(sql`update usage_counter set window_start = now() - interval '2 minutes'`);
    expect(await use()).toBe(true);
  });
});

it("login codes: works on this project's Vercel addresses, and says so when the email fails", async () => {
  vi.stubEnv("BETTER_AUTH_SECRET", "a-test-secret-of-at-least-32-characters");
  vi.stubEnv("BETTER_AUTH_URL", "");
  vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "pause.example.app");
  vi.stubEnv("VERCEL_URL", "pause-abc.example.app");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  const { getAuth } = await import("@/server/auth");
  const ask = async () => (await getAuth().handler(new Request(
    "https://pause.example.app/api/auth/email-otp/send-verification-otp",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "login@example.com", type: "sign-in" }),
    },
  ))).status;
  // Better Auth skips its address check in tests, so look at the list it uses.
  expect(getAuth().options).toMatchObject({
    baseURL: "https://pause.example.app",
    trustedOrigins: ["https://pause.example.app", "https://pause-abc.example.app"],
  });
  expect(await ask()).toBe(200);
  vi.stubEnv("RESEND_API_KEY", "key");
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 403 })));
  expect(await ask()).toBe(503);
});

it("login answers only on the addresses this site uses", async () => {
  vi.stubEnv("BETTER_AUTH_SECRET", "a-test-secret-of-at-least-32-characters");
  const { getAuth } = await import("@/server/auth");
  const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
  info.mockClear();
  const post = async (path: string, body: object) => (await getAuth().handler(new Request(
    `${getAuth().options.baseURL}/api/auth${path}`,
    { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) },
  ))).status;
  const email = ann.email;
  for (const path of [
    "/email-otp/request-password-reset", "/forget-password/email-otp", "/email-otp/verify-email", "/email-otp/check-verification-otp",
    "/sign-up/email", "/sign-in/email", "/change-email", "/update-user", "/delete-user",
  ]) {
    expect([400, 401, 404], path).toContain(await post(path, { email, name: "x", password: "long-password-1", otp: "000000", type: "sign-in", newEmail: "b@example.com", role: "coordinator" }));
  }
  expect(info).not.toHaveBeenCalled();
  expect(await post("/email-otp/send-verification-otp", { email, type: "sign-in" })).toBe(200);
  expect(info).toHaveBeenCalledTimes(1);
});

it("asks the database for the full certificate check, which is what it already does", () => {
  expect(secureAddress("postgresql://u:p@h/db?sslmode=require&channel_binding=require"))
    .toBe("postgresql://u:p@h/db?sslmode=verify-full&channel_binding=require");
  for (const same of ["postgresql://u:p@localhost/db", "postgresql://u:p@h/db?sslmode=disable", "postgresql://u:p@h/db?uselibpqcompat=true&sslmode=require"]) {
    expect(secureAddress(same)).toBe(same);
  }
});

it("settling an unknown order is refused", async () => {
  await expect(settle("nope", "p")).rejects.toEqual(code("NOT_FOUND"));
  expect(await db.select().from(intake)).toHaveLength(0);
});
