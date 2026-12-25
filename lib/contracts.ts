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
  privacy: "draft-2026-12-25",
  treatment: "draft-2026-12",
  telehealth: "draft-2026-12",
} as const;

// ---------- Public data ----------

/** "Something else, or not sure". Every therapist can take it, and it opens a box for the patient's own words. */
export const NOT_SURE = "not-sure";
export const MAX_TOPICS = 3;
export const MAX_OWN_WORDS = 300;

/** What the admin can change on the Settings page. */
export interface ClinicFacts {
  street: string;
  city: string;
  state: string;
  postcode: string;
  mapsLink: string;
  /** +91 and ten digits. */
  phone: string;
  /** As patients read it. Empty: not said anywhere. */
  hours: string;
  paymentMethods: string;
  /** Patients can move or cancel online until this many hours before. */
  changeHours: number;
  /** How often they can move one session online. */
  maxMoves: number;
  /** Patients can add their own words to "Something else, or not sure" when they book. */
  ownWords: boolean;
}

/** The same facts, ready to show. */
export interface ClinicDto extends ClinicFacts {
  address: string;
  phoneDisplay: string;
  phoneHref: string;
  whatsapp: string;
  /** true once the admin saved the rule, so the website may state it. */
  ruleConfirmed: boolean;
}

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
  /** One to three, in the order they were chosen. */
  topicSlugs: string[];
  /** Only with NOT_SURE. Only the therapist ever reads it. */
  ownWords?: string;
  fullName: string;
  phone: string; // Indian mobile, with or without +91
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

/** Everything is optional. */
export interface IntakeInput {
  whatBringsYou?: string;
  goals?: string;
  previousSupport?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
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
  /** Money the clinic took itself for this session. */
  clinicPayment: ClinicPaymentDto | null;
  intakeSubmitted: boolean;
  meetingUrl: string | null;
}

export type ClinicMethod = "cash" | "upi" | "card" | "bank";

export interface ClinicPaymentDto { id: string; amountPaise: number; method: ClinicMethod; receivedOn: string }

export interface BookingEventDto {
  kind: string;
  at: string;
  /** Who did it: a name or email of staff, "Patient", or null for the website itself. */
  who: string | null;
  from: string | null;
  to: string | null;
}

/** One booking on its own page. The admin sees the topics, never the patient's own words. */
export interface CoordinatorBookingDetailDto extends CoordinatorBookingDto {
  patientId: string;
  topics: string[];
  /** The patient also wrote something, which only the therapist reads. */
  ownWords: boolean;
  bookedAt: string;
  paidAt: string | null;
  refundedAt: string | null;
  paymentId: string | null;
  isTest: boolean;
  /** This therapist's normal fee for the format, to start from when the clinic takes the money. */
  usualFeePaise: number | null;
  events: BookingEventDto[];
}

/** One day or one month of the numbers. */
export interface AmountPoint { label: string; date: string; amountPaise: number }

export interface OverviewDto {
  /** Sessions from today on, for seven days. */
  week: { date: string; sessions: number; free: number }[];
  month: { sessions: number; netPaise: number; newPatients: number };
  lastMonth: { sessions: number; netPaise: number; newPatients: number };
  editsWaiting: { therapistId: string; name: string }[];
  formsWaiting: number;
  refundsWaiting: number;
  /** Sessions to come that no email could be sent about. */
  emailsFailed: { bookingId: string; reference: string }[];
  therapists: { id: string; name: string; photoUrl: string | null; sessions: number; free: number; nextFree: string | null }[];
  /** Some of the money is only pretend, because the site is still being tested. */
  testMoney: boolean;
}

export interface PatientRowDto {
  id: string;
  name: string;
  email: string;
  phone: string;
  sessions: number;
  last: string | null;
  next: string | null;
  paidPaise: number;
  since: string;
}

export interface PatientListDto { patients: PatientRowDto[]; total: number }

export interface PatientDetailDto extends PatientRowDto {
  cancelled: number;
  missed: number;
  refundedPaise: number;
  bookings: CoordinatorBookingDto[];
}

/** One movement of money: something that came in, or a refund that went out. */
export interface MoneyRowDto {
  id: string;
  /** India date. */
  date: string;
  kind: "received" | "refunded" | "refund_waiting";
  way: "online" | ClinicMethod;
  amountPaise: number;
  bookingId: string;
  reference: string;
  patientName: string;
  therapistId: string;
  therapistName: string;
  sessionAt: string;
  isTest: boolean;
}

export interface MoneyDto {
  from: string;
  to: string;
  receivedPaise: number;
  onlinePaise: number;
  clinicPaise: number;
  refundedPaise: number;
  waitingPaise: number;
  netPaise: number;
  points: AmountPoint[];
  therapists: {
    id: string; name: string; netPaise: number; completed: number; missed: number; cancelled: number; toCome: number;
  }[];
  /** Sessions that took place in these days without any payment written down. */
  unpaid: { bookingId: string; reference: string; patientName: string; startsAt: string }[];
  rows: MoneyRowDto[];
  testMoney: boolean;
}

export interface StaffTopicDto extends TopicDto {
  hidden: boolean;
  therapists: number;
  /** A booking says it, so it can be hidden but not deleted. */
  used: boolean;
}

export interface ActivityDto {
  id: string;
  at: string;
  kind: string;
  who: string | null;
  detail: string | null;
  area: "booking" | "therapist" | "settings" | "times" | "patient" | "money" | "looked";
  link: string | null;
  subject: string | null;
  from: string | null;
  to: string | null;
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

/** What a therapist may ask to change in their own profile. The clinic decides about fees and the session length. */
export type ProfileFields = Pick<TherapistInput, "name" | "title" | "qualifications" | "registration" | "bio" | "languages" | "topicSlugs">;
export type ProfileDraft = Partial<ProfileFields>;
export type MyProfileInput = ProfileFields & Pick<TherapistInput, "photo">;

export interface ProfileEditDto {
  id: string;
  status: "waiting" | "returned";
  draft: ProfileDraft;
  photo: "keep" | "new" | "remove";
  /** The new picture, for the admin and the therapist to look at. */
  photoBase64: string | null;
  note: string | null;
  sentAt: string;
}

/** A therapist's own profile page. */
export interface MyProfileDto {
  therapist: TherapistDto;
  published: boolean;
  bookable: boolean;
  topics: TopicDto[];
  onlineEnabled: boolean;
  edit: ProfileEditDto | null;
  /** The last answer, when nothing is waiting. */
  approvedAt: string | null;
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
  topics: string[];
  /** What the patient wrote themselves, if their topic was not in the list. */
  ownWords: string | null;
  /** Where the patient is. Asked when they join an online session, so empty before. */
  patientCity: string;
  /** This patient's earlier sessions with the same therapist that took place. */
  earlier: { count: number; last: string | null };
  intake: (IntakeInput & { submittedAt: string }) | null;
}
