import "server-only";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { cache } from "react";
import { getDb } from "@/db";
import { patientProfile } from "@/db/schema";
import type { CurrentUserDto, UserRole } from "@/lib/contracts";
import { getAuth } from "./auth";
import { AppError } from "./core/errors";

/** Who is logged in, looked up once per request. */
export const viewer = cache(async (): Promise<CurrentUserDto | null> => {
  // First, so Next.js knows the page depends on the visitor and never builds it ahead.
  const requestHeaders = await headers();
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  if (!session) return null;
  const [profile] = await getDb().select().from(patientProfile)
    .where(eq(patientProfile.userId, session.user.id));
  return {
    id: session.user.id,
    email: session.user.email,
    role: session.user.role as UserRole,
    fullName: profile?.fullName ?? null,
    phone: profile?.phone ?? null,
  };
});

export async function viewerAs(role: UserRole): Promise<CurrentUserDto> {
  const current = await viewer();
  if (!current) throw new AppError("NOT_SIGNED_IN");
  if (current.role !== role) throw new AppError("NOT_ALLOWED");
  return current;
}
