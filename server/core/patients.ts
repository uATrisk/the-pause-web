import "server-only";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { accessLog, booking, clinicPayment, patientProfile, payment, slot, user } from "@/db/schema";
import type { MyDetailsInput, PatientDetailDto, PatientListDto, PatientRowDto } from "@/lib/contracts";
import { tidyName } from "@/lib/tidy";
import { note } from "./activity";
import { AppError, parse } from "./errors";
import { indianPhone, personName } from "./inputs";
import { coordinatorRows } from "./reads";

const MOST = 100;
const happened = sql`${booking.status} in ('confirmed', 'completed') and ${slot.endsAt} < now()`;

/** Everyone who has ever booked, with what the clinic needs to know about them. Never a topic or an answer. */
function rows() {
  const paidOnline = sql<number>`coalesce(sum(${payment.amountPaise}) filter (where ${payment.status} = 'paid'), 0)::int`;
  const paidHere = sql<number>`coalesce(sum(${clinicPayment.amountPaise}), 0)::int`;
  return getDb().select({
    id: user.id, name: patientProfile.fullName, email: user.email, phone: patientProfile.phone,
    sessions: sql<number>`count(*) filter (where ${happened})::int`,
    last: sql<string | null>`max(${slot.startsAt}) filter (where ${happened})`,
    next: sql<string | null>`min(${slot.startsAt}) filter (where ${booking.status} = 'confirmed' and ${slot.endsAt} >= now())`,
    since: sql<string>`min(${booking.createdAt})`,
    paidPaise: sql<number>`${paidOnline} + ${paidHere}`,
    refundedPaise: sql<number>`coalesce(sum(${payment.amountPaise}) filter (where ${payment.status} = 'refunded'), 0)::int`,
    cancelled: sql<number>`count(*) filter (where ${booking.status} = 'cancelled')::int`,
    missed: sql<number>`count(*) filter (where ${booking.status} = 'no_show')::int`,
    total: sql<number>`count(*) over ()::int`,
  }).from(patientProfile).innerJoin(user, eq(user.id, patientProfile.userId))
    // Only real bookings count: a time that was held and never paid for is not one.
    .innerJoin(booking, and(eq(booking.patientId, user.id), sql`${booking.status} not in ('held', 'expired')`))
    .innerJoin(slot, eq(slot.id, booking.slotId))
    .leftJoin(payment, eq(payment.bookingId, booking.id))
    .leftJoin(clinicPayment, and(eq(clinicPayment.bookingId, booking.id), sql`${clinicPayment.removedAt} is null`));
}
type Row = Awaited<ReturnType<typeof rows>>[number];

const iso = (moment: string | null) => moment && new Date(moment).toISOString();
const toPatient = (r: Row): PatientRowDto => ({
  id: r.id, name: tidyName(r.name), email: r.email, phone: r.phone, sessions: r.sessions, last: iso(r.last), next: iso(r.next), paidPaise: r.paidPaise, since: iso(r.since)!,
});

/** `find` looks in the name, the email, the phone and the booking number. */
export async function patients(actorId: string, find = ""): Promise<PatientListDto> {
  const text = find.trim().slice(0, 100);
  await getDb().insert(accessLog).values({ actorId, action: text ? "patients_searched" : "patients_listed" });
  const like = `%${text.replace(/[\\%_]/g, "\\$&")}%`;
  const digits = text.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
  const found = await rows()
    .where(text ? or(
      ilike(patientProfile.fullName, like), ilike(user.email, like),
      digits.length >= 4 ? ilike(patientProfile.phone, `%${digits}%`) : undefined,
      sql`exists (select 1 from ${booking} b where b.patient_id = ${user.id} and b.reference ilike ${like})`,
    ) : undefined)
    .groupBy(user.id, patientProfile.userId)
    .orderBy(desc(sql`max(${booking.createdAt})`)).limit(MOST);
  return { patients: found.map(toPatient), total: found[0]?.total ?? 0 };
}

export async function patientDetail(actorId: string, id: string): Promise<PatientDetailDto | null> {
  if (typeof id !== "string" || id.length > 100) return null;
  const [row] = await rows().where(eq(user.id, id)).groupBy(user.id, patientProfile.userId);
  if (!row) return null;
  await getDb().insert(accessLog).values({ actorId, action: "patient_viewed", patientId: id });
  const bookings = await coordinatorRows(and(eq(booking.patientId, id), sql`${booking.status} <> 'expired'`));
  return { ...toPatient(row), cancelled: row.cancelled, missed: row.missed, refundedPaise: row.refundedPaise, bookings: bookings.reverse() };
}

const detailsSchema = z.object({ fullName: personName("Type the patient’s name."), phone: indianPhone });

/** For a wrong number or a name with a mistake in it. The email is their login, so only they can change it. */
export async function changePatient(actorId: string, id: string, input: MyDetailsInput) {
  const data = parse(detailsSchema, input);
  return getDb().transaction(async (tx) => {
    const [before] = await tx.select().from(patientProfile).where(eq(patientProfile.userId, id)).for("update");
    if (!before) throw new AppError("NOT_FOUND");
    const changed = [before.fullName !== data.fullName && "name", before.phone !== data.phone && "phone number"].filter(Boolean).join(" and ");
    if (changed) {
      await tx.update(patientProfile).set({ ...data, updatedAt: sql`now()` }).where(eq(patientProfile.userId, id));
      await note(tx, actorId, "patient_changed", { patientId: id, detail: changed });
    }
    return data;
  });
}
