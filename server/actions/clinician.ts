"use server";
import { z } from "zod";
import * as bookings from "@/server/core/bookings";
import { parse } from "@/server/core/errors";
import { run } from "@/server/run";

export async function recordOutcome(input: { bookingId: string; outcome: "completed" | "no_show" }) {
  return run("clinician", "recordOutcome", async (me) => {
    const data = parse(z.object({ bookingId: z.uuid(), outcome: z.enum(["completed", "no_show"]) }), input);
    return bookings.recordOutcome({ id: me.id, role: "clinician" }, data.bookingId, data.outcome);
  });
}
