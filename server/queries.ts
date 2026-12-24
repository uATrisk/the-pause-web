import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import type { CurrentUserDto, UserRole } from "@/lib/contracts";
import {
  bookingOptions, clinicianSchedule, clinicianSession, coordinatorBooking, coordinatorBookings,
  patientBookings, staffSlots, type DateRange,
} from "./core/reads";
import { listApplications, openApplication, sentApplication } from "./core/applications";
import { emailReachesEveryone, onlineEnabled } from "./core/env";
import { ownTherapist, staffTherapists } from "./core/therapists";
import { actingAs, viewer } from "./viewer";

/** Reads for Server Components. See CONTRACT.md for what each one returns. */

const HOME: Record<UserRole, string> = {
  patient: "/account", clinician: "/clinician", coordinator: "/coordinator",
};

export async function getCurrentUser(): Promise<CurrentUserDto | null> {
  return viewer();
}

/** Sends people to log in, or to their own area when their login cannot open this one. */
export async function requireRole(role: UserRole): Promise<CurrentUserDto> {
  const current = await viewer();
  if (!current) redirect("/login");
  return actingAs(current, role) ?? redirect(HOME[current.role]);
}

export async function getBookingOptions() {
  await connection(); // read at request time, never during the build
  return bookingOptions();
}

export async function getTherapist(slug: string) {
  const { therapists } = await getBookingOptions();
  return therapists.find((t) => t.slug === slug) ?? null;
}

export async function getMyBookings() {
  return patientBookings((await requireRole("patient")).id);
}

export async function getMyBooking(id: string) {
  const [found] = await patientBookings((await requireRole("patient")).id, id);
  return found ?? null;
}

export async function getCoordinatorBookings(dates: DateRange) {
  return coordinatorBookings((await requireRole("coordinator")).id, dates);
}

export async function getCoordinatorBooking(id: string) {
  return coordinatorBooking((await requireRole("coordinator")).id, id);
}

export async function getCoordinatorSlots(dates: DateRange) {
  await requireRole("coordinator");
  return staffSlots(dates);
}

/** Times with the names of the people who booked them. */
export async function getSchedule(dates: DateRange, therapistId?: string) {
  const { id } = await requireRole("coordinator");
  return staffSlots(dates, { therapistId, names: true, actorId: id });
}

/** A therapist's own profile and times. */
export async function getMyTimes(dates: DateRange) {
  const own = await ownTherapist((await requireRole("clinician")).id);
  return { therapist: own, onlineEnabled: onlineEnabled(), slots: await staffSlots(dates, { therapistId: own.id, names: true }) };
}

export async function getStaffTherapists() {
  await requireRole("coordinator");
  return staffTherapists();
}

/** The form behind a private link. The link is the key, so nobody logs in. */
export async function getOpenApplication(token: string) {
  await connection();
  return openApplication(token);
}

/** Forms that new therapists have not finished yet, or that wait for the admin. */
export async function getApplications() {
  await requireRole("coordinator");
  return listApplications();
}

export async function getApplication(id: string) {
  await requireRole("coordinator");
  return sentApplication(id);
}

/** Whether a login code can reach any email address, or only the owner of the email account. */
export function loginCodesReachEveryone() {
  return emailReachesEveryone();
}

export async function getClinicianSchedule(dates: DateRange) {
  return clinicianSchedule((await requireRole("clinician")).id, dates);
}

export async function getClinicianSession(id: string) {
  return clinicianSession((await requireRole("clinician")).id, id);
}
