import "server-only";
import { tidyName } from "@/lib/tidy";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { cache } from "react";
import { getDb } from "@/db";
import { patientProfile, therapist } from "@/db/schema";
import type { CurrentUserDto, UserRole } from "@/lib/contracts";
import { getAuth } from "./auth";
import { AppError } from "./core/errors";

/** Who is logged in, looked up once per request. */
export const viewer = cache(async (): Promise<CurrentUserDto | null> => {
  // First, so Next.js knows the page depends on the visitor and never builds it ahead.
  const requestHeaders = await headers();
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  if (!session) return null;
  const role = session.user.role as UserRole;
  const [[profile], areas] = await Promise.all([
    getDb().select().from(patientProfile).where(eq(patientProfile.userId, session.user.id)),
    areasOf(session.user.id, role),
  ]);
  return {
    id: session.user.id,
    email: session.user.email,
    role,
    areas,
    fullName: profile ? tidyName(profile.fullName) : null,
    phone: profile?.phone ?? null,
  };
});

/**
 * Patients and therapists have one area each. The admin can also book for themselves, and gets the
 * therapist area only while a therapist profile is linked to their own login.
 */
export async function areasOf(userId: string, role: UserRole): Promise<UserRole[]> {
  if (role !== "coordinator") return [role];
  const [own] = await getDb().select({ id: therapist.id }).from(therapist).where(eq(therapist.userId, userId));
  return own ? ["coordinator", "clinician", "patient"] : ["coordinator", "patient"];
}

/** The person in one area. They then have only the rights of that area, whatever else their login can open. */
export function actingAs(current: CurrentUserDto, role: UserRole): CurrentUserDto | null {
  return current.areas.includes(role) ? { ...current, role } : null;
}

export async function viewerAs(role: UserRole): Promise<CurrentUserDto> {
  const current = await viewer();
  if (!current) throw new AppError("NOT_SIGNED_IN");
  const acting = actingAs(current, role);
  if (!acting) throw new AppError("NOT_ALLOWED");
  return acting;
}
