import { sql } from "drizzle-orm";
import {
  bigint, boolean, check, date, index, integer, jsonb, pgEnum, pgTable, primaryKey, text, timestamp,
  uniqueIndex, uuid,
} from "drizzle-orm/pg-core";

type ApplicationDraft = import("../lib/contracts").ApplicationDraft;

const at = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => at("created_at").notNull().defaultNow();

// ---------- Login (shape required by Better Auth) ----------

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: text("role", { enum: ["patient", "clinician", "coordinator"] }).notNull().default("patient"),
  createdAt: createdAt(),
  updatedAt: at("updated_at").notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: at("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: createdAt(),
  updatedAt: at("updated_at").notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
}, (t) => [index("session_user_idx").on(t.userId)]);

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: at("access_token_expires_at"),
  refreshTokenExpiresAt: at("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: createdAt(),
  updatedAt: at("updated_at").notNull().defaultNow(),
}, (t) => [index("account_user_idx").on(t.userId)]);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: at("expires_at").notNull(),
  createdAt: createdAt(),
  updatedAt: at("updated_at").notNull().defaultNow(),
}, (t) => [index("verification_identifier_idx").on(t.identifier)]);

export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

/** Our own counters, for limits per email address or per person. Keys are hashed. */
export const usageCounter = pgTable("usage_counter", {
  key: text("key").primaryKey(),
  windowStart: at("window_start").notNull(),
  count: integer("count").notNull(),
});

// ---------- Clinic ----------

export const sessionFormat = pgEnum("session_format", ["clinic", "online"]);
export const bookingStatus = pgEnum("booking_status", [
  "held", "confirmed", "cancelled", "completed", "no_show", "expired",
]);
export const paymentStatus = pgEnum("payment_status", [
  "created", "paid", "failed", "refund_pending", "refunded",
]);

export const therapist = pgTable("therapist", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  /** The clinician's login. Empty until they have an account. */
  userId: text("user_id").unique().references(() => user.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  title: text("title").notNull(),
  qualifications: text("qualifications").notNull(),
  registration: text("registration"),
  bio: text("bio").notNull(),
  languages: text("languages").array().notNull(),
  photoUrl: text("photo_url"),
  sessionMinutes: integer("session_minutes").notNull(),
  feeClinicPaise: integer("fee_clinic_paise"),
  feeOnlinePaise: integer("fee_online_paise"),
  isDemo: boolean("is_demo").notNull().default(false),
  /** Only published therapists are visible or bookable. */
  published: boolean("published").notNull().default(false),
  displayOrder: integer("display_order").notNull().default(0),
  createdAt: createdAt(),
}, (t) => [
  check("therapist_fees_positive",
    sql`(${t.feeClinicPaise} is null or ${t.feeClinicPaise} >= 100) and (${t.feeOnlinePaise} is null or ${t.feeOnlinePaise} >= 100)`),
  check("therapist_minutes_sane", sql`${t.sessionMinutes} between 15 and 180`),
]);

/** Kept apart from the profile, so lists never carry whole pictures. Always a small JPEG. */
export const therapistPhoto = pgTable("therapist_photo", {
  therapistId: uuid("therapist_id").primaryKey().references(() => therapist.id, { onDelete: "cascade" }),
  jpegBase64: text("jpeg_base64").notNull(),
});

/** Who changed a therapist, and what kind of change. A login decides who can read private answers. */
export const therapistEvent = pgTable("therapist_event", {
  id: uuid("id").primaryKey().defaultRandom(),
  therapistId: uuid("therapist_id").notNull().references(() => therapist.id, { onDelete: "cascade" }),
  kind: text("kind", {
    enum: ["added", "approved", "changed", "shown", "hidden", "made_test", "made_real", "login_set", "login_removed"],
  }).notNull(),
  actorId: text("actor_id").notNull().references(() => user.id),
  createdAt: createdAt(),
}, (t) => [index("therapist_event_therapist_idx").on(t.therapistId)]);

/**
 * A profile that a new therapist fills in from a private link, and that the admin then approves. The link itself
 * is not kept: it is made from the id and a secret (see server/core/applications.ts).
 */
export const therapistApplication = pgTable("therapist_application", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** Whom the admin invited, in the admin's own words. */
  invitedName: text("invited_name").notNull(),
  /** open: the therapist can write. sent: it waits for the admin. */
  status: text("status", { enum: ["open", "sent", "approved", "closed"] }).notNull().default("open"),
  /** Half-finished answers too, so nothing here is checked yet. Emptied once it is approved or closed. */
  draft: jsonb("draft").$type<ApplicationDraft>(),
  photoBase64: text("photo_base64"),
  /** What the admin asked to change. */
  note: text("note"),
  expiresAt: at("expires_at").notNull(),
  sentAt: at("sent_at"),
  invitedBy: text("invited_by").notNull().references(() => user.id),
  /** Who approved or closed it. */
  decidedBy: text("decided_by").references(() => user.id),
  therapistId: uuid("therapist_id").references(() => therapist.id, { onDelete: "set null" }),
  createdAt: createdAt(),
  updatedAt: at("updated_at").notNull().defaultNow(),
}, (t) => [index("therapist_application_status_idx").on(t.status)]);

export const topic = pgTable("topic", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  label: text("label").notNull(),
  displayOrder: integer("display_order").notNull().default(0),
});

export const therapistTopic = pgTable("therapist_topic", {
  therapistId: uuid("therapist_id").notNull().references(() => therapist.id, { onDelete: "cascade" }),
  topicId: uuid("topic_id").notNull().references(() => topic.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.therapistId, t.topicId] })]);

/**
 * A bookable time. The migration also adds an exclusion constraint
 * (slot_no_overlap) so one therapist can never have two overlapping slots,
 * counting the gap after each session.
 */
export const slot = pgTable("slot", {
  id: uuid("id").primaryKey().defaultRandom(),
  therapistId: uuid("therapist_id").notNull().references(() => therapist.id),
  format: sessionFormat("format").notNull(),
  startsAt: at("starts_at").notNull(),
  endsAt: at("ends_at").notNull(),
  blockedUntil: at("blocked_until").notNull(),
  removedAt: at("removed_at"),
  createdAt: createdAt(),
}, (t) => [
  index("slot_therapist_start_idx").on(t.therapistId, t.startsAt),
  check("slot_times_ordered", sql`${t.startsAt} < ${t.endsAt} and ${t.endsAt} <= ${t.blockedUntil}`),
]);

export const patientProfile = pgTable("patient_profile", {
  userId: text("user_id").primaryKey().references(() => user.id),
  fullName: text("full_name").notNull(),
  phone: text("phone").notNull(),
  updatedAt: at("updated_at").notNull().defaultNow(),
});

export const booking = pgTable("booking", {
  id: uuid("id").primaryKey().defaultRandom(),
  reference: text("reference").notNull().unique(),
  patientId: text("patient_id").notNull().references(() => user.id),
  slotId: uuid("slot_id").notNull().references(() => slot.id),
  topicId: uuid("topic_id").notNull().references(() => topic.id),
  status: bookingStatus("status").notNull().default("held"),
  holdExpiresAt: at("hold_expires_at"),
  patientCity: text("patient_city").notNull(),
  /** Set when the patient confirms, just before joining, that they are in India. */
  locationConfirmedAt: at("location_confirmed_at"),
  meetingUrl: text("meeting_url"),
  /** An online session without cameras. The patient may change it until the session ends. */
  audioOnly: boolean("audio_only").notNull().default(false),
  selfReschedules: integer("self_reschedules").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: at("updated_at").notNull().defaultNow(),
}, (t) => [
  // The rule that makes a double booking impossible, whatever the code does.
  uniqueIndex("booking_one_active_per_slot").on(t.slotId)
    .where(sql`${t.status} in ('held', 'confirmed', 'completed', 'no_show')`),
  index("booking_patient_idx").on(t.patientId),
  check("booking_hold_has_expiry", sql`${t.status} <> 'held' or ${t.holdExpiresAt} is not null`),
]);

export const payment = pgTable("payment", {
  id: uuid("id").primaryKey().defaultRandom(),
  bookingId: uuid("booking_id").notNull().unique().references(() => booking.id),
  provider: text("provider", { enum: ["razorpay", "mock"] }).notNull(),
  amountPaise: integer("amount_paise").notNull(),
  status: paymentStatus("status").notNull().default("created"),
  orderId: text("order_id").unique(),
  paymentId: text("payment_id").unique(),
  refundId: text("refund_id"),
  paidAt: at("paid_at"),
  refundedAt: at("refunded_at"),
  createdAt: createdAt(),
}, (t) => [check("payment_amount_positive", sql`${t.amountPaise} >= 100`)]);

/** What happened to a booking, and who did it. */
export const bookingEvent = pgTable("booking_event", {
  id: uuid("id").primaryKey().defaultRandom(),
  bookingId: uuid("booking_id").notNull().references(() => booking.id),
  kind: text("kind").notNull(),
  actorId: text("actor_id").references(() => user.id),
  fromSlotId: uuid("from_slot_id").references(() => slot.id),
  toSlotId: uuid("to_slot_id").references(() => slot.id),
  createdAt: createdAt(),
}, (t) => [index("booking_event_booking_idx").on(t.bookingId)]);

export const consent = pgTable("consent", {
  id: uuid("id").primaryKey().defaultRandom(),
  bookingId: uuid("booking_id").notNull().references(() => booking.id),
  patientId: text("patient_id").notNull().references(() => user.id),
  kind: text("kind", { enum: ["privacy", "treatment", "telehealth"] }).notNull(),
  noticeVersion: text("notice_version").notNull(),
  givenAt: at("given_at").notNull().defaultNow(),
}, (t) => [uniqueIndex("consent_once").on(t.bookingId, t.kind)]);

/** Private. Only the assigned clinician may read it. */
export const intake = pgTable("intake", {
  bookingId: uuid("booking_id").primaryKey().references(() => booking.id),
  whatBringsYou: text("what_brings_you").notNull(),
  goals: text("goals").notNull(),
  previousSupport: text("previous_support").notNull(),
  emergencyContactName: text("emergency_contact_name").notNull(),
  emergencyContactPhone: text("emergency_contact_phone").notNull(),
  submittedAt: at("submitted_at").notNull().defaultNow(),
});

/** Emails waiting to be sent. The text is written at send time and never stored. */
export const emailJob = pgTable("email_job", {
  id: uuid("id").primaryKey().defaultRandom(),
  bookingId: uuid("booking_id").notNull().references(() => booking.id),
  kind: text("kind", {
    enum: ["confirmed", "cancelled", "rescheduled", "reminder", "paid_too_late", "link_ready"],
  }).notNull(),
  /** Stops the same email being queued twice. */
  dedupeKey: text("dedupe_key").notNull().unique(),
  attempts: integer("attempts").notNull().default(0),
  lastTriedAt: at("last_tried_at"),
  sentAt: at("sent_at"),
  createdAt: createdAt(),
});

/** Who among the staff looked at patient records. */
export const accessLog = pgTable("access_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  actorId: text("actor_id").notNull().references(() => user.id),
  action: text("action").notNull(),
  bookingId: uuid("booking_id").references(() => booking.id),
  rangeFrom: date("range_from"),
  rangeTo: date("range_to"),
  createdAt: createdAt(),
}, (t) => [index("access_log_booking_idx").on(t.bookingId)]);
