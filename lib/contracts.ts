/**
 * Shared types and fixed values. Safe to import from both screens and server
 * code: there are no secrets and no database access here.
 */

export type SessionFormat = "clinic" | "online";
export type UserRole = "patient" | "clinician" | "coordinator";
export type BookingStatus =
  | "held" // slot reserved, waiting for payment
  | "confirmed" // paid
  | "cancelled"
  | "completed"
  | "no_show"
  | "expired"; // payment did not arrive in time
export type PaymentStatus = "created" | "paid" | "failed" | "refund_pending" | "refunded";

export type ErrorCode =
  | "NOT_SIGNED_IN" // send the person to the login screen
  | "NOT_ALLOWED" // signed in, but the wrong role
  | "NOT_FOUND" // missing, or it belongs to someone else
  | "INVALID_INPUT" // see error.fields
  | "SLOT_TAKEN" // go back to the slot list and reload it
  | "FEE_CHANGED" // the person saw another fee: show error.fields.feePaise and ask again
  | "BOOKING_CLASH" // the patient already has a session at that time
  | "TOO_LATE" // past the cut-off, contact the clinic
  | "LIMIT_REACHED" // no more self-service reschedules
  | "WRONG_STATE" // for example, cancelling a cancelled booking
  | "TOO_EARLY" // the session link is not open yet
  | "LINK_NOT_READY" // the coordinator has not added the session link yet
  | "PAYMENT_NOT_VERIFIED"
  | "PAYMENT_UNAVAILABLE" // the payment service did not answer, try again
  | "SLOT_OVERLAP" // coordinator only
  | "TOO_MANY_REQUESTS"
  | "SERVER_ERROR";

export type ActionResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: { code: ErrorCode; message: string; fields?: Record<string, string> };
    };

/** Change these when the wording of a notice changes. They are stored with each consent. */
export const NOTICE_VERSIONS = {
  privacy: "draft-2026-12",
  treatment: "draft-2026-12",
  telehealth: "draft-2026-12",
} as const;

// ---------- Public data ----------

export interface TopicDto {
  slug: string;
  label: string;
}

export interface TherapistDto {
  id: string;
  slug: string;
  name: string;
  title: string;
  qualifications: string;
  registration: string | null;
  bio: string;
  languages: string[];
  photoUrl: string | null;
  topicSlugs: string[];
  sessionMinutes: number;
  /** Whole paise. null means this format is not offered. */
  feeClinicPaise: number | null;
  feeOnlinePaise: number | null;
  /** true for made-up test profiles. Show a "Test profile" label. */
  isDemo: boolean;
}

/** A therapist on the booking page. */
export interface BookableTherapistDto extends TherapistDto {
  /** Their first open time, or null when there is none. */
  nextFree: string | null;
}

export interface BookingOptionsDto {
  topics: TopicDto[];
  therapists: BookableTherapistDto[];
  /** false hides every online choice until the video service is approved. */
  onlineEnabled: boolean;
}

export interface SlotDto {
  id: string;
  startsAt: string; // ISO, UTC
  endsAt: string;
  format: SessionFormat;
  feePaise: number;
}

// ---------- Patient ----------

/** What the profile icon shows. */
export interface AccountDto {
  fullName: string | null;
  email: string;
  areas: UserRole[];
}

export interface CurrentUserDto {
  /** Every area this login may open. The first one is its home. */
  areas: UserRole[];
  id: string;
  email: string;
  role: UserRole;
  fullName: string | null;
  phone: string | null;
}

export interface StartBookingInput {
  slotId: string;
  topicSlug: string;
  fullName: string;
  phone: string; // Indian mobile, with or without +91
  city: string;
  isAdult: boolean; // must be true
  isInIndia: boolean; // must be true
  /** For an online session: talk without cameras. Left out, it is a video session. */
  audioOnly?: boolean;
  /** The fee on the "Pay" button. Another fee is never charged. */
  feePaise: number;
  consents: {
    privacy: boolean; // must be true
    treatment: boolean; // must be true
    telehealth: boolean; // must be true for an online session
  };
}

export interface CheckoutDto {
  bookingId: string;
  reference: string;
  provider: "razorpay" | "mock";
  keyId: string | null;
  orderId: string;
  amountPaise: number;
  currency: "INR";
  holdExpiresAt: string;
  prefill: { name: string; email: string; contact: string };
}

export interface ConfirmPaymentInput {
  bookingId: string;
  orderId: string;
  paymentId: string;
  signature: string;
}

export interface PatientBookingDto {
  id: string;
  reference: string;
  status: BookingStatus;
  startsAt: string;
  endsAt: string;
  format: SessionFormat;
  /** Only ever true for an online session. */
  audioOnly: boolean;
  therapist: { slug: string; name: string; photoUrl: string | null };
  holdExpiresAt: string | null;
  /** null when the clinic made the booking, so nothing was paid online. */
  payment: { amountPaise: number; status: PaymentStatus; paidAt: string | null; paymentId: string | null; isTest: boolean } | null;
  canCancel: boolean;
  canReschedule: boolean;
  changesCloseAt: string;
  intakeSubmitted: boolean;
  /** true from 15 minutes before an online session until it ends. */
  canJoin: boolean;
}

export interface MyDetailsInput { fullName: string; phone: string }

export interface IntakeInput {
  whatBringsYou: string;
  goals?: string;
  previousSupport?: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
}

// ---------- Coordinator ----------

export interface CoordinatorBookingDto {
  id: string;
  reference: string;
  status: BookingStatus;
  startsAt: string;
  endsAt: string;
  format: SessionFormat;
  audioOnly: boolean;
  therapistId: string;
  therapistName: string;
  patientName: string;
  patientEmail: string;
  patientPhone: string;
  payment: { amountPaise: number; status: PaymentStatus } | null;
  intakeSubmitted: boolean;
  meetingUrl: string | null;
}

export interface CoordinatorSlotDto extends Omit<SlotDto, "feePaise"> {
  therapistId: string;
  therapistName: string;
  booked: boolean;
  /** Who booked it. Only on the pages that show a schedule, and null while someone is still paying. */
  session: { bookingId: string; patientName: string } | null;
}

export interface CreateSlotsInput {
  therapistId: string;
  format: SessionFormat;
  date: string; // YYYY-MM-DD, India date
  startTimes: string[]; // ["19:00", "20:15"], India time
  /** The same day and times for this many weeks in a row. Left out, only that date. */
  weeks?: number;
}

/** The admin books an open time for someone who called or sent a message. */
export interface BookForPatientInput {
  slotId: string;
  fullName: string;
  phone: string;
  /** The patient logs in with this, and gets the booking emails. */
  email: string;
  /** For an online session: talk without cameras. */
  audioOnly?: boolean;
  /** The patient told the clinic that they are an adult and agree. Must be true. */
  agreed: boolean;
}

/** A therapist adds their own times, so the server knows whose they are. */
export type CreateOwnSlotsInput = Omit<CreateSlotsInput, "therapistId">;

/** A therapist as the admin sees them, on the website or not. */
export interface StaffTherapistDto extends TherapistDto {
  /** The admin has chosen to show this profile. */
  published: boolean;
  /** Patients can see and book this therapist now. A test profile steps aside for real ones. */
  bookable: boolean;
  loginEmail: string | null;
  upcomingSessions: number;
  /** Has at least one time from now on, booked or free. */
  hasTimes: boolean;
}

export interface TherapistInput {
  name: string;
  title: string;
  qualifications: string;
  registration: string; // may be empty
  bio: string;
  languages: string[];
  topicSlugs: string[];
  sessionMinutes: number;
  /** Whole paise. null means this format is not offered. */
  feeClinicPaise: number | null;
  feeOnlinePaise: number | null;
  /** A new small JPEG as base64, null to remove the photo, or left out to keep it. */
  photo?: string | null;
}

/** What a new therapist has written so far. Anything can still be missing. */
export interface ApplicationDraft extends Omit<TherapistInput, "sessionMinutes" | "photo"> {
  sessionMinutes: number | null;
  /** The login they would like. */
  email: string;
}

export interface SaveApplicationInput {
  /** The secret part of the private link. */
  token: string;
  draft: ApplicationDraft;
  /** A new small JPEG as base64, null to remove it, or left out to keep it. */
  photo?: string | null;
  /** Finished: give it to the clinic. */
  send: boolean;
}

/** The form as the therapist sees it. */
export interface OpenApplicationDto {
  status: "open" | "sent" | "approved";
  draft: ApplicationDraft;
  photo: string | null;
  note: string | null;
  topics: TopicDto[];
  /** Answers that are still missing, so the form opens where the therapist stopped. Empty for a new form. */
  missing: string[];
  /** Approved, and they can log in. */
  hasLogin: boolean;
}

/** One in the admin's list. */
export interface ApplicationRowDto {
  id: string;
  name: string;
  state: "invited" | "started" | "sent" | "returned" | "expired";
  /** India date of the last day the link works. */
  until: string;
  link: string;
}

export interface ApplicationDto {
  id: string;
  name: string;
  draft: ApplicationDraft;
  photo: string | null;
}

export interface ApproveApplicationInput {
  id: string;
  therapist: TherapistInput;
  /** Empty for no login yet. */
  email: string;
  isDemo: boolean;
  /** Put the profile on the website now. */
  show: boolean;
}

// ---------- Clinician ----------

export interface ClinicianSessionDto {
  id: string;
  reference: string;
  status: BookingStatus;
  startsAt: string;
  endsAt: string;
  format: SessionFormat;
  audioOnly: boolean;
  patientName: string;
  intakeSubmitted: boolean;
  meetingUrl: string | null;
}

export interface ClinicianSessionDetailDto extends ClinicianSessionDto {
  topicLabel: string;
  /** Where the patient said they are, confirmed again when they join. */
  patientCity: string;
  /** This patient's earlier sessions with the same therapist that took place. */
  earlier: { count: number; last: string | null };
  intake: (IntakeInput & { submittedAt: string }) | null;
}
