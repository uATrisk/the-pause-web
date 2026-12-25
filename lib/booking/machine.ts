import { formatFee } from "@/lib/format";
import type { ActionResult, CheckoutDto, ErrorCode, SlotDto, StartBookingInput } from "@/lib/contracts";

/**
 * Decides what the booking screens show next. No React and no server calls
 * here, so every case can be tested quickly.
 */

export const STEPS = ["topic", "therapist", "time", "privacy", "details", "pay"] as const;
export type Step = (typeof STEPS)[number];

export interface PatientDetails {
  fullName: string;
  phone: string;
  isAdult: boolean;
  isInIndia: boolean;
  treatment: boolean;
  telehealth: boolean;
}

export interface Problem {
  message: string;
  /** Extra help to show beside the message. */
  help?: "account" | "clinic";
}

export interface BookingState {
  step: Step;
  /** Up to three, in the order they were chosen. */
  topics: string[];
  /** Written beside "Something else". Only the therapist ever reads it. */
  ownWords: string;
  therapist: string | null;
  slot: SlotDto | null;
  /** An online session without cameras. */
  audioOnly: boolean;
  privacy: boolean;
  signedIn: boolean;
  details: PatientDetails | null;
  checkout: CheckoutDto | null;
  problem: Problem | null;
  /** Messages beside the fields of the details step. */
  fields: Record<string, string>;
  /** Changes when the list of times must be loaded again. */
  slotsVersion: number;
  /** "checking" means money may have moved, so paying again is blocked. */
  payment: "ready" | "checking" | "confirmed";
}

export type BookingEvent =
  | { type: "topics"; topics: string[]; ownWords: string; /** Still fits these topics, or was chosen on another page. */ therapist: string | null }
  | { type: "therapist"; therapist: string }
  | { type: "slot"; slot: SlotDto; audioOnly?: boolean }
  | { type: "privacy" }
  | { type: "signedIn" }
  | { type: "details"; details: PatientDetails }
  | { type: "back" }
  | { type: "paying" }
  | { type: "started"; result: ActionResult<CheckoutDto> }
  | { type: "windowClosed" }
  | { type: "windowFailed" }
  | { type: "paid"; result: ActionResult<{ status: string }> };

type Failure = { code: ErrorCode; message: string; fields?: Record<string, string> };

export function firstState(signedIn: boolean): BookingState {
  return {
    step: "topic", topics: [], ownWords: "", therapist: null, slot: null, audioOnly: false, privacy: false, signedIn, details: null,
    checkout: null, problem: null, fields: {}, slotsVersion: 0, payment: "ready",
  };
}

export const stepNumber = (step: Step) => STEPS.indexOf(step) + 1;

/** What a page that loads again needs to go on. */
export type KeptBooking = Pick<BookingState, "step" | "topics" | "ownWords" | "therapist" | "slot" | "audioOnly" | "privacy" | "details"> & { userId: string | null };

export const toKeep = ({ step, topics, ownWords, therapist, slot, audioOnly, privacy, details }: BookingState, userId: string | null): KeptBooking =>
  ({ step, topics, ownWords, therapist, slot, audioOnly, privacy, details, userId });

/** The booking after the page was loaded again, at the step it was, or the last one that still makes sense. */
export function resumed(kept: KeptBooking, userId: string | null, now: number): BookingState {
  const first = firstState(userId !== null);
  // Someone else has logged in here since.
  if (kept.userId !== null && userId !== null && kept.userId !== userId) return first;
  const { topics, ownWords, therapist, privacy } = kept;
  const slot = kept.slot && Date.parse(kept.slot.startsAt) > now ? kept.slot : null;
  const details = userId !== null && kept.userId === userId ? kept.details : null;
  const answered: Record<Step, boolean> = {
    topic: topics.length > 0, therapist: therapist !== null, time: slot !== null,
    privacy: privacy && userId !== null, details: details !== null, pay: false,
  };
  const open = STEPS.findIndex((step) => !answered[step]);
  return {
    ...first, step: STEPS[Math.min(open, Math.max(0, STEPS.indexOf(kept.step)))],
    topics, ownWords, therapist, slot, audioOnly: kept.audioOnly, privacy, details,
  };
}

/** The held booking can be paid again only while its time is still kept. */
export function heldCheckout(state: BookingState, now: number): CheckoutDto | null {
  return state.checkout && Date.parse(state.checkout.holdExpiresAt) > now ? state.checkout : null;
}

export function nextState(state: BookingState, event: BookingEvent): BookingState {
  // After money may have moved, the only thing left is the answer about it.
  if (state.payment !== "ready" && event.type !== "paid") return state;
  const clear = { problem: null, fields: {} };

  switch (event.type) {
    case "topics": {
      const same = event.topics.join() === state.topics.join() && event.ownWords === state.ownWords;
      const stays = event.therapist === state.therapist;
      return {
        ...state, ...clear, step: "therapist", topics: event.topics, ownWords: event.ownWords, therapist: event.therapist,
        slot: stays ? state.slot : null, checkout: same && stays ? state.checkout : null,
      };
    }
    case "therapist": {
      const same = event.therapist === state.therapist;
      return {
        ...state, ...clear, step: "time", therapist: event.therapist,
        slot: same ? state.slot : null, checkout: same ? state.checkout : null,
      };
    }
    case "slot": {
      const audioOnly = event.slot.format === "online" && event.audioOnly === true;
      const same = event.slot.id === state.slot?.id && audioOnly === state.audioOnly;
      return { ...state, ...clear, step: "privacy", slot: event.slot, audioOnly, checkout: same ? state.checkout : null };
    }
    case "privacy":
      return { ...state, ...clear, privacy: true, step: state.signedIn ? "details" : "privacy" };
    case "signedIn":
      return { ...state, ...clear, signedIn: true, step: state.privacy ? "details" : "privacy" };
    case "details":
      return { ...state, ...clear, step: "pay", details: event.details, checkout: null };
    case "back":
      return { ...state, ...clear, step: STEPS[Math.max(0, STEPS.indexOf(state.step) - 1)] };
    case "paying":
      return { ...state, ...clear };
    case "started":
      return event.result.ok
        ? { ...state, ...clear, checkout: event.result.data }
        : startFailed({ ...state, ...clear, checkout: null }, event.result.error);
    case "windowClosed":
      return { ...state, problem: { message: "The payment window was closed, so you have not paid yet. You can try again." } };
    case "windowFailed":
      return { ...state, problem: { message: "The payment window did not open and no money was taken. Please try again." } };
    case "paid":
      return paid(state, event.result);
  }
}

function startFailed(state: BookingState, error: Failure): BookingState {
  const problem = { message: error.message };
  switch (error.code) {
    case "SLOT_TAKEN":
      return {
        ...state, step: "time", slot: null, slotsVersion: state.slotsVersion + 1,
        problem: { message: "Someone else has just taken that time. Please choose another one. You have not paid." },
      };
    case "FEE_CHANGED": {
      const feePaise = Number(error.fields?.feePaise);
      if (!state.slot || !Number.isInteger(feePaise)) return { ...state, problem };
      return {
        ...state, slot: { ...state.slot, feePaise },
        problem: { message: `The fee for this session is now ${formatFee(feePaise)}. You have not paid yet.` },
      };
    }
    case "BOOKING_CLASH":
      return {
        ...state, step: "time", slot: null, slotsVersion: state.slotsVersion + 1,
        problem: { message: "You already have a session at that time. Choose another time, or see your sessions.", help: "account" },
      };
    case "NOT_SIGNED_IN":
      return {
        ...state, step: "privacy", signedIn: false,
        problem: { message: "You were logged out. Please enter your email again. Your answers are still here." },
      };
    case "INVALID_INPUT": {
      const fields = error.fields ?? {};
      if (fields.topicSlugs || fields.ownWords) return { ...state, step: "topic", problem: { message: fields.topicSlugs ?? fields.ownWords } };
      if (fields["consents.privacy"]) return { ...state, step: "privacy", privacy: false, problem: { message: fields["consents.privacy"] } };
      const known = Object.keys(fields).length > 0 && !fields.slotId;
      return known ? { ...state, step: "details", fields } : { ...state, problem };
    }
    case "NOT_ALLOWED":
      return { ...state, problem: { message: "Booking needs a patient login. Log out, then use a different email." } };
    default:
      // The answers stay on the screen, so the person can simply try again.
      return { ...state, problem: { ...problem, help: "clinic" } };
  }
}

function paid(state: BookingState, result: ActionResult<{ status: string }>): BookingState {
  if (result.ok && result.data.status === "confirmed") {
    return { ...state, problem: null, payment: "confirmed" };
  }
  if (!result.ok && result.error.code === "SLOT_TAKEN") {
    return {
      ...state, step: "time", slot: null, checkout: null, payment: "ready", slotsVersion: state.slotsVersion + 1,
      problem: { message: "Your payment arrived after the time was given away. Your money will be returned. Please choose another time." },
    };
  }
  return {
    ...state, payment: "checking",
    problem: { message: "We’re checking your payment. Please don’t pay again.", help: "account" },
  };
}

/** The same checks as the server, so mistakes show before the payment step. */
export function checkDetails(d: PatientDetails, online: boolean): Record<string, string> {
  const fields: Record<string, string> = {};
  if (!d.fullName.trim()) fields.fullName = "Enter your full name.";
  if (!/^(\+?91|0)?[6-9]\d{9}$/.test(d.phone.replace(/[\s()-]/g, ""))) fields.phone = "Enter a 10-digit Indian mobile number.";
  if (!d.isAdult) fields.isAdult = "Online booking is only for people aged 18 or older.";
  if (!d.isInIndia) fields.isInIndia = "We can only offer sessions to people who are in India.";
  if (!d.treatment) fields["consents.treatment"] = "Please give your consent to continue.";
  if (online && !d.telehealth) fields["consents.telehealth"] = "Please give your consent for an online session.";
  return fields;
}

export function bookingInput(state: BookingState): StartBookingInput | null {
  const { topics, slot, details: d, privacy } = state;
  if (topics.length === 0 || !slot || !d) return null;
  return {
    slotId: slot.id, topicSlugs: topics, ownWords: state.ownWords, fullName: d.fullName, phone: d.phone, feePaise: slot.feePaise,
    isAdult: d.isAdult, isInIndia: d.isInIndia, audioOnly: state.audioOnly,
    consents: { privacy, treatment: d.treatment, telehealth: d.telehealth },
  };
}
