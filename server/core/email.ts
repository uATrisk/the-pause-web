import "server-only";
import { and, asc, eq, gt, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { getDb, type Tx } from "@/db";
import { booking, emailJob, slot, user } from "@/db/schema";
import { formatDateTime, formatPlace } from "@/lib/format";
import { appUrl, emailConfig } from "./env";
import { logError } from "./errors";

type Kind = (typeof emailJob.$inferInsert)["kind"];
interface Message { to: string; subject: string; text: string; idempotencyKey: string }

/** Waits 2, 10 and 50 minutes, then hours, up to a day. Together the tries cover about three days. */
const MAX_ATTEMPTS = 8;
const retryAfter = sql`least(interval '2 minutes' * power(5, ${emailJob.attempts} - 1), interval '1 day')`;

async function deliver(message: Message) {
  const config = emailConfig();
  if (config.mode === "console") {
    console.info(`\n--- TEST EMAIL to ${message.to} ---\n${message.subject}\n\n${message.text}\n---\n`);
    return;
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": message.idempotencyKey,
    },
    body: JSON.stringify({
      from: config.from, to: [message.to], subject: message.subject, text: message.text,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    // 401: wrong key. 403: without an own domain, only the Resend account's own address gets email.
    console.error(`[resend] answered ${response.status}`);
    throw new Error(`Email service answered ${response.status}`);
  }
}

export async function sendLoginCode(email: string, code: string) {
  await deliver({
    to: email,
    subject: "Your login code for The Pause",
    text: `Your login code is ${code}\n\nIt works for 10 minutes. If you did not ask for it, you can ignore this email.`,
    idempotencyKey: crypto.randomUUID(),
  });
}

export async function queueEmail(tx: Tx, bookingId: string, kind: Kind, once: string) {
  await tx.insert(emailJob)
    .values({ bookingId, kind, dedupeKey: `${kind}:${bookingId}:${once}` })
    .onConflictDoNothing();
}

/** Emails never mention the reason for the visit, the therapist or the session link. */
export function bookingEmail(
  kind: Kind,
  b: { reference: string; startsAt: Date; format: "clinic" | "online"; audioOnly: boolean },
): { subject: string; text: string } {
  const when = formatDateTime(b.startsAt.toISOString()).replace("\u00a0", " ");
  const account = `See your booking: ${appUrl()}/account`;
  const details = `Booking ${b.reference}\n${when} (India time)\n${formatPlace(b)}`;
  const body: Record<Kind, [string, string]> = {
    confirmed: ["Your booking is confirmed",
      `Your booking is confirmed.\n\n${details}\n\nPlease fill in the short form in your account before your visit.`],
    rescheduled: ["Your booking has a new time", `Your booking has moved.\n\n${details}`],
    cancelled: ["Your booking is cancelled",
      `Booking ${b.reference} is cancelled. If a refund is due, its status is in your account.`],
    reminder: ["Reminder about your booking", `This is a reminder.\n\n${details}`],
    link_ready: ["Your booking details are ready",
      `Your joining details are ready.\n\n${details}\n\nYou can join from your account from 15 minutes before the start.`],
    paid_too_late: ["Your payment is being refunded",
      `Your payment for ${b.reference} arrived after the time had been released, so the booking was not made. We are refunding the full amount.`],
  };
  const [subject, text] = body[kind];
  return { subject: `${subject} | The Pause`, text: `${text}\n\n${account}` };
}

/** Sends whatever is waiting. Failed emails are tried again later. */
export async function sendQueuedEmails(limit = 20) {
  const db = getDb();
  const waiting = and(
    isNull(emailJob.sentAt),
    lt(emailJob.attempts, MAX_ATTEMPTS),
    or(isNull(emailJob.lastTriedAt), lt(emailJob.lastTriedAt, sql`now() - ${retryAfter}`)),
  );
  // News about a session is no use once it has started or is cancelled. News about money always is.
  const stillTrue = or(
    inArray(emailJob.kind, ["cancelled", "paid_too_late"]),
    and(eq(booking.status, "confirmed"), gt(slot.startsAt, sql`now()`)),
  );
  const jobs = await db
    .select({
      id: emailJob.id, kind: emailJob.kind, to: user.email,
      reference: booking.reference, startsAt: slot.startsAt, format: slot.format, audioOnly: booking.audioOnly,
    })
    .from(emailJob)
    .innerJoin(booking, eq(booking.id, emailJob.bookingId))
    .innerJoin(user, eq(user.id, booking.patientId))
    .innerJoin(slot, eq(slot.id, booking.slotId))
    .where(and(waiting, stillTrue))
    .orderBy(asc(emailJob.createdAt))
    .limit(limit);

  let sent = 0;
  for (const job of jobs) {
    // Claim it first, so two runs at the same moment cannot both send it.
    const claimed = await db.update(emailJob)
      .set({ attempts: sql`${emailJob.attempts} + 1`, lastTriedAt: sql`now()` })
      .where(and(eq(emailJob.id, job.id), waiting))
      .returning({ id: emailJob.id });
    if (claimed.length === 0) continue;
    try {
      await deliver({ to: job.to, ...bookingEmail(job.kind, job), idempotencyKey: job.id });
      await db.update(emailJob).set({ sentAt: sql`now()` }).where(eq(emailJob.id, job.id));
      sent++;
    } catch (error) {
      logError("email", error);
    }
  }
  return sent;
}
