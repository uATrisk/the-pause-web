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

export interface BookingOptionsDto {
  topics: TopicDto[];
  therapists: TherapistDto[];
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

export interface CurrentUserDto {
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
  therapist: { slug: string; name: string; photoUrl: string | null };
  holdExpiresAt: string | null;
  payment: { amountPaise: number; status: PaymentStatus; paidAt: string | null } | null;
  canCancel: boolean;
  canReschedule: boolean;
  changesCloseAt: string;
  intakeSubmitted: boolean;
  /** true from 15 minutes before an online session until it ends. */
  canJoin: boolean;
}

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
}

export interface CreateSlotsInput {
  therapistId: string;
  format: SessionFormat;
  date: string; // YYYY-MM-DD, India date
  startTimes: string[]; // ["19:00", "20:15"], India time
}

// ---------- Clinician ----------

export interface ClinicianSessionDto {
  id: string;
  reference: string;
  status: BookingStatus;
  startsAt: string;
  endsAt: string;
  format: SessionFormat;
  patientName: string;
  intakeSubmitted: boolean;
  meetingUrl: string | null;
}

export interface ClinicianSessionDetailDto extends ClinicianSessionDto {
  topicLabel: string;
  /** Where the patient said they are, confirmed again when they join. */
  patientCity: string;
  intake: (IntakeInput & { submittedAt: string }) | null;
}
