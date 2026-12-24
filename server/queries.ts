import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import type { CurrentUserDto, UserRole } from "@/lib/contracts";
import {
  bookingOptions, clinicianSchedule, clinicianSession, coordinatorBooking, coordinatorBookings,
  coordinatorSlots, patientBookings, type DateRange,
} from "./core/reads";
import { viewer } from "./viewer";

/** Reads for Server Components. See CONTRACT.md for what each one returns. */

const HOME: Record<UserRole, string> = {
  patient: "/account", clinician: "/clinician", coordinator: "/coordinator",
};

export async function getCurrentUser(): Promise<CurrentUserDto | null> {
  return viewer();
}

/** Sends people to log in, or to their own area when the role is wrong. */
export async function requireRole(role: UserRole): Promise<CurrentUserDto> {
  const current = await viewer();
  if (!current) redirect("/login");
  if (current.role !== role) redirect(HOME[current.role]);
  return current;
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
  return coordinatorSlots(dates);
}

export async function getClinicianSchedule(dates: DateRange) {
  return clinicianSchedule((await requireRole("clinician")).id, dates);
}

export async function getClinicianSession(id: string) {
  return clinicianSession((await requireRole("clinician")).id, id);
}
