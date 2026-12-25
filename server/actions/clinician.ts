"use server";
import { z } from "zod";
import type { CreateOwnSlotsInput, MyProfileInput } from "@/lib/contracts";
import * as bookings from "@/server/core/bookings";
import { AppError, parse } from "@/server/core/errors";
import { withinLimit } from "@/server/core/limits";
import * as edits from "@/server/core/profile-edits";
import * as slots from "@/server/core/slots";
import { ownTherapist } from "@/server/core/therapists";
import { run } from "@/server/run";

/** Therapists change only their own times. Whose they are comes from the login, never from the page. */
export async function createMySlots(input: CreateOwnSlotsInput) {
  return run("clinician", "createMySlots", async (me) =>
    slots.createSlots(me.id, { ...input, therapistId: (await ownTherapist(me.id)).id }));
}

export async function changeMySlot(input: { slotId: string; date: string; time: string }) {
  return run("clinician", "changeMySlot", async (me) => slots.changeSlot(me.id, input, (await ownTherapist(me.id)).id));
}

export async function removeMySlot(input: { slotId: string }) {
  return run("clinician", "removeMySlot", async (me) =>
    slots.removeSlot(me.id, parse(z.object({ slotId: z.uuid() }), input).slotId, (await ownTherapist(me.id)).id));
}

export async function setMyMeetingUrl(input: { bookingId: string; url: string }) {
  return run("clinician", "setMyMeetingUrl", async (me) => {
    const { bookingId } = parse(z.object({ bookingId: z.uuid() }), input);
    return bookings.setMeetingUrl(me.id, bookingId, input.url, (await ownTherapist(me.id)).id);
  });
}

export async function recordOutcome(input: { bookingId: string; outcome: "completed" | "no_show" }) {
  return run("clinician", "recordOutcome", async (me) => {
    const data = parse(z.object({ bookingId: z.uuid(), outcome: z.enum(["completed", "no_show"]) }), input);
    return bookings.recordOutcome({ id: me.id, role: "clinician" }, data.bookingId, data.outcome);
  });
}

/** Nothing changes on the website yet. The admin reads it first. */
export async function sendMyProfile(input: MyProfileInput) {
  return run("clinician", "sendMyProfile", async (me) => {
    if (!(await withinLimit("my-profile", me.id, 60, 3600))) throw new AppError("TOO_MANY_REQUESTS");
    return edits.sendEdit(me.id, (await ownTherapist(me.id)).id, input);
  });
}

export async function withdrawMyProfile() {
  return run("clinician", "withdrawMyProfile", async (me) => edits.withdrawEdit((await ownTherapist(me.id)).id));
}
