import { describe, expect, it } from "vitest";
import {
  bookingInput, checkDetails, firstState, heldCheckout, nextState, resumed, toKeep, type BookingState, type PatientDetails,
} from "@/lib/booking/machine";
import type { CheckoutDto, ErrorCode, SlotDto } from "@/lib/contracts";
import { addDays, daysBetween, daySpan, indiaDate, isDate } from "@/lib/dates";
import { safeNext } from "@/lib/safe-next";

const slot: SlotDto = { id: "s1", startsAt: "2030-01-01T13:00:00.000Z", endsAt: "2030-01-01T13:50:00.000Z", format: "online", feePaise: 10_100 };
const details: PatientDetails = { fullName: "Asha Example", phone: "98000 00001", isAdult: true, isInIndia: true, treatment: true, telehealth: true };
const checkout: CheckoutDto = {
  bookingId: "b1", reference: "TP-1", provider: "mock", keyId: null, orderId: "o1", amountPaise: 10_100, currency: "INR",
  holdExpiresAt: "2030-01-01T10:15:00.000Z", prefill: { name: "", email: "", contact: "" },
};
const before = Date.parse("2030-01-01T10:10:00Z");
const after = Date.parse("2030-01-01T10:20:00Z");

function atPay(signedIn = true): BookingState {
  let state = firstState(signedIn);
  state = nextState(state, { type: "topics", topics: ["burnout", "not-sure"], ownWords: "In my own words", therapist: null });
  state = nextState(state, { type: "therapist", therapist: "a" });
  state = nextState(state, { type: "slot", slot });
  state = nextState(state, { type: "privacy" });
  if (!signedIn) state = nextState(state, { type: "signedIn" });
  return nextState(state, { type: "details", details });
}
const fail = (code: ErrorCode, fields?: Record<string, string>) => ({ ok: false as const, error: { code, message: `server: ${code}`, fields } });
const started = (code: ErrorCode, fields?: Record<string, string>) => nextState(atPay(), { type: "started", result: fail(code, fields) });
const paid = (code: ErrorCode) => nextState({ ...atPay(), checkout }, { type: "paid", result: fail(code) });

describe("the normal way through", () => {
  it("reaches payment, with or without a login", () => {
    expect(atPay(true).step).toBe("pay");
    expect(atPay(false).step).toBe("pay");
    expect(bookingInput(atPay())).toEqual({
      slotId: "s1", topicSlugs: ["burnout", "not-sure"], ownWords: "In my own words", fullName: "Asha Example", phone: "98000 00001", isAdult: true, isInIndia: true, audioOnly: false, feePaise: 10_100,
      consents: { privacy: true, treatment: true, telehealth: true },
    });
  });
  it("asks for the email only after the privacy notice is accepted", () => {
    let state = nextState({ ...firstState(false), step: "privacy" }, { type: "privacy" });
    expect(state).toMatchObject({ step: "privacy", privacy: true, signedIn: false });
    state = nextState(state, { type: "signedIn" });
    expect(state.step).toBe("details");
  });
  it("keeps the answers when going back", () => {
    let state = atPay();
    for (const step of ["details", "privacy", "time", "therapist", "topic", "topic"]) {
      state = nextState(state, { type: "back" });
      expect(state.step).toBe(step);
    }
    expect(state).toMatchObject({ topics: ["burnout", "not-sure"], ownWords: "In my own words", therapist: "a", slot, details });
  });
  it("forgets the time when the therapist changes", () => {
    expect(nextState(atPay(), { type: "therapist", therapist: "b" })).toMatchObject({ slot: null, checkout: null });
  });
  it("keeps the therapist and the time when the topics change and the therapist still fits", () => {
    const paying = { ...atPay(), checkout };
    expect(nextState(paying, { type: "topics", topics: ["worry"], ownWords: "", therapist: "a" })).toMatchObject({ topics: ["worry"], therapist: "a", slot, checkout: null });
    expect(nextState(paying, { type: "topics", topics: ["sleep"], ownWords: "", therapist: null })).toMatchObject({ therapist: null, slot: null, checkout: null });
    const same = { type: "topics" as const, topics: ["burnout", "not-sure"], ownWords: "In my own words", therapist: "a" };
    expect(nextState(paying, same).checkout).toBe(checkout);
  });
  it("sends audio only for an online time, and asks for a new payment when the choice changes", () => {
    const paying = { ...atPay(), checkout };
    expect(nextState(paying, { type: "slot", slot, audioOnly: false })).toMatchObject({ audioOnly: false, checkout });
    const quiet = nextState(paying, { type: "slot", slot, audioOnly: true });
    expect(quiet).toMatchObject({ audioOnly: true, checkout: null });
    expect(bookingInput({ ...quiet, details })).toMatchObject({ audioOnly: true });
    expect(nextState(paying, { type: "slot", slot: { ...slot, id: "s2", format: "clinic" }, audioOnly: true })).toMatchObject({ audioOnly: false });
  });
  it("finishes only when the booking is confirmed", () => {
    expect(nextState(atPay(), { type: "paid", result: { ok: true, data: { status: "confirmed" } } }).payment).toBe("confirmed");
    expect(nextState(atPay(), { type: "paid", result: { ok: true, data: { status: "held" } } }).payment).toBe("checking");
  });
});

describe("starting a booking fails", () => {
  it.each(["SLOT_TAKEN", "BOOKING_CLASH"] as const)("%s goes back to a fresh list of times", (code) => {
    expect(started(code)).toMatchObject({ step: "time", slot: null, slotsVersion: 1, details });
    expect(started(code).problem).not.toBeNull();
  });
  it("NOT_SIGNED_IN asks for the code again and keeps the answers", () => {
    const state = started("NOT_SIGNED_IN");
    expect(state).toMatchObject({ step: "privacy", signedIn: false, privacy: true, slot, details });
    expect(nextState(state, { type: "signedIn" })).toMatchObject({ step: "details", details });
  });
  it("INVALID_INPUT goes to the step that has the field", () => {
    expect(started("INVALID_INPUT", { phone: "Wrong" })).toMatchObject({ step: "details", fields: { phone: "Wrong" } });
    expect(started("INVALID_INPUT", { topicSlugs: "Again" }).step).toBe("topic");
    expect(started("INVALID_INPUT", { "consents.privacy": "Read" })).toMatchObject({ step: "privacy", privacy: false });
    expect(started("INVALID_INPUT", { slotId: "Bad" })).toMatchObject({ step: "pay" });
  });
  it("FEE_CHANGED shows the new fee and asks again", () => {
    const state = started("FEE_CHANGED", { feePaise: "15000" });
    expect(state).toMatchObject({ step: "pay", slot: { id: "s1", feePaise: 15_000 }, details, checkout: null, payment: "ready" });
    expect(state.problem?.message).toContain("₹150");
    expect(bookingInput(state)?.feePaise).toBe(15_000);
    expect(started("FEE_CHANGED")).toMatchObject({ step: "pay", slot });
  });
  it.each([
    "NOT_ALLOWED", "NOT_FOUND", "TOO_LATE", "LIMIT_REACHED", "WRONG_STATE", "TOO_EARLY", "LINK_NOT_READY",
    "PAYMENT_NOT_VERIFIED", "PAYMENT_UNAVAILABLE", "SLOT_OVERLAP", "TOO_MANY_REQUESTS", "SERVER_ERROR",
  ] as const)("%s stays on payment with every answer", (code) => {
    const state = started(code);
    expect(state).toMatchObject({ step: "pay", topics: ["burnout", "not-sure"], slot, details, payment: "ready" });
    expect(state.problem?.message).toBeTruthy();
  });
});

describe("the page is loaded again", () => {
  const kept = (state: BookingState, userId: string | null) => JSON.parse(JSON.stringify(toKeep(state, userId)));
  it("goes on at the same step with every answer, and holds no payment", () => {
    const state = resumed(kept({ ...atPay(), checkout }, "u1"), "u1", before);
    expect(state).toEqual({ ...atPay(), checkout: null });
    expect(resumed(kept({ ...atPay(), step: "time" }, "u1"), "u1", before)).toMatchObject({ step: "time", slot });
  });
  it("goes back to the last step that still makes sense", () => {
    const late = Date.parse(slot.startsAt) + 1;
    expect(resumed(kept(atPay(), "u1"), "u1", late)).toMatchObject({ step: "time", slot: null });
    expect(resumed(kept(atPay(), "u1"), null, before)).toMatchObject({ step: "privacy", privacy: true, details: null, slot });
  });
  it("shows nothing to someone else", () => {
    expect(resumed(kept(atPay(), "u1"), "u2", before)).toEqual(firstState(true));
  });
});

describe("the payment window", () => {
  const holding = nextState(atPay(), { type: "started", result: { ok: true, data: checkout } });
  it.each(["windowClosed", "windowFailed"] as const)("%s keeps the same checkout while the time is held", (type) => {
    const state = nextState(holding, { type });
    expect(state).toMatchObject({ step: "pay", payment: "ready" });
    expect(state.problem).not.toBeNull();
    expect(heldCheckout(state, before)).toBe(checkout);
    expect(heldCheckout(state, after)).toBeNull();
  });
});

describe("checking a payment fails", () => {
  it("SLOT_TAKEN says the money comes back", () => {
    expect(paid("SLOT_TAKEN")).toMatchObject({ step: "time", slot: null, checkout: null, payment: "ready", slotsVersion: 1 });
    expect(paid("SLOT_TAKEN").problem?.message).toMatch(/money will be returned/);
  });
  it.each([
    "NOT_SIGNED_IN", "NOT_ALLOWED", "NOT_FOUND", "INVALID_INPUT", "BOOKING_CLASH", "TOO_LATE", "LIMIT_REACHED", "WRONG_STATE",
    "TOO_EARLY", "LINK_NOT_READY", "PAYMENT_NOT_VERIFIED", "PAYMENT_UNAVAILABLE", "SLOT_OVERLAP", "TOO_MANY_REQUESTS", "SERVER_ERROR",
  ] as const)("%s never offers to pay again", (code) => {
    const state = paid(code);
    expect(state.payment).toBe("checking");
    expect(state.problem?.message).toMatch(/don’t pay again/);
    expect(nextState(state, { type: "back" })).toBe(state);
    expect(nextState(state, { type: "paying" })).toBe(state);
  });
});

it("checks the details like the server does", () => {
  expect(checkDetails(details, true)).toEqual({});
  expect(checkDetails({ ...details, telehealth: false }, false)).toEqual({});
  expect(Object.keys(checkDetails({ fullName: " ", phone: "12345", isAdult: false, isInIndia: false, treatment: false, telehealth: false }, true)))
    .toEqual(["fullName", "phone", "isAdult", "isInIndia", "consents.treatment", "consents.telehealth"]);
});

it("only follows paths on this site after login", () => {
  expect(safeNext("/account/bookings/1?x=1")).toBe("/account/bookings/1?x=1");
  for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "/\t/evil.example", "javascript:alert(1)", "", undefined, ["/a"]]) {
    expect(safeNext(bad)).toBeNull();
  }
});

it("works in India dates", () => {
  expect(indiaDate("2026-12-23T18:30:00Z")).toBe("2026-12-24");
  expect(indiaDate("2026-12-23T18:29:59Z")).toBe("2026-12-23");
  expect(daySpan("2026-12-21", "2026-12-27")).toMatch(/^21 to 27 Dec/);
  expect(daySpan("2026-12-28", "2027-01-03")).toMatch(/^28 Dec to 3 Jan/);
  expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  expect(daysBetween("2026-12-31", "2027-01-02")).toBe(2);
  expect(isDate("2026-02-30")).toBe(false);
  expect(isDate("2026-02-28")).toBe(true);
});
