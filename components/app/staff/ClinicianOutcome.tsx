"use client";

import type { BookingStatus } from "@/lib/contracts";
import { recordOutcome } from "@/server/actions/clinician";
import { Outcome } from "./Outcome";
import { markScheduleChanged } from "./RefreshOnReturn";

export function ClinicianOutcome(props: { bookingId: string; status: BookingStatus; startsAt: string; now: string }) {
  return <Outcome {...props} record={recordOutcome} onSaved={markScheduleChanged} />;
}
