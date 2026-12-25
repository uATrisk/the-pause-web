import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { clinicOf } from "@/lib/clinic";
import { tidyName } from "@/lib/tidy";
import type { CurrentUserDto, UserRole } from "@/lib/contracts";
import {
  bookingOptions, clinicianSchedule, clinicianSession, coordinatorBooking, coordinatorBookings,
  patientBookings, staffSlots, type DateRange,
} from "./core/reads";
import { activityList } from "./core/activity";
import { clinicFacts, staffTopics } from "./core/clinic";
import { money } from "./core/money";
import { overview } from "./core/overview";
import { patientDetail, patients } from "./core/patients";
import { myProfile, waitingEdit } from "./core/profile-edits";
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

/** How the therapist who is logged in is called on the website. */
export const getMyName = cache(async () => {
  const current = await viewer();
  // Without a profile yet, the page itself says what is wrong.
  const own = current && actingAs(current, "clinician") ? await ownTherapist(current.id).catch(() => null) : null;
  return own && tidyName(own.name);
});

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

/** A therapist's own profile, with the changes that wait for the clinic. */
export async function getMyProfile() {
  return myProfile(await ownTherapist((await requireRole("clinician")).id));
}

export async function getWaitingEdit(therapistId: string) {
  await requireRole("coordinator");
  return waitingEdit(therapistId);
}

export async function getOverview() {
  await requireRole("coordinator");
  return overview();
}

export async function getPatients() {
  return patients((await requireRole("coordinator")).id);
}

export async function getPatient(id: string) {
  return patientDetail((await requireRole("coordinator")).id, id);
}

export async function getMoney(dates: DateRange) {
  await requireRole("coordinator");
  return money(dates);
}

export async function getActivity(show: "changes" | "looked", before?: string) {
  await requireRole("coordinator");
  return activityList(show, before);
}

export async function getStaffTopics() {
  await requireRole("coordinator");
  return staffTopics();
}

/** The clinic's address, hours and rules. Public, and read once per request. Without a database, the fixed facts. */
export const getClinic = cache(async () => (process.env.DATABASE_URL ? clinicFacts() : clinicOf()));
