"use server";
import { z } from "zod";
import type { BookForPatientInput, ClinicMethod, CreateSlotsInput, MyDetailsInput } from "@/lib/contracts";
import * as bookings from "@/server/core/bookings";
import { AppError, parse } from "@/server/core/errors";
import { withinLimit } from "@/server/core/limits";
import * as money from "@/server/core/money";
import * as people from "@/server/core/patients";
import * as slots from "@/server/core/slots";
import { run } from "@/server/run";

const id = z.uuid();

export async function createSlots(input: CreateSlotsInput) {
  return run("coordinator", "createSlots", async (me) => slots.createSlots(me.id, input));
}

export async function removeSlot(input: { slotId: string }) {
  return run("coordinator", "removeSlot", async (me) =>
    slots.removeSlot(me.id, parse(z.object({ slotId: id }), input).slotId));
}

export async function changeSlot(input: { slotId: string; date: string; time: string }) {
  return run("coordinator", "changeSlot", async (me) => slots.changeSlot(me.id, input));
}

export async function bookForPatient(input: BookForPatientInput) {
  return run("coordinator", "bookForPatient", async (me) => bookings.bookForPatient(me.id, input));
}

export async function setMeetingUrl(input: { bookingId: string; url: string }) {
  return run("coordinator", "setMeetingUrl", async (me) => {
    const { bookingId } = parse(z.object({ bookingId: id }), input);
    return bookings.setMeetingUrl(me.id, bookingId, input.url);
  });
}

export async function setAudioOnlyForPatient(input: { bookingId: string; audioOnly: boolean }) {
  return run("coordinator", "setAudioOnlyForPatient", async (me) => {
    const { bookingId, audioOnly } = parse(z.object({ bookingId: id, audioOnly: z.boolean() }), input);
    return bookings.setAudioOnly({ id: me.id, role: "coordinator" }, bookingId, audioOnly);
  });
}

export async function cancelBookingForPatient(input: { bookingId: string; refund: boolean }) {
  return run("coordinator", "cancelBookingForPatient", async (me) => {
    const { bookingId, refund } = parse(z.object({ bookingId: id, refund: z.boolean() }), input);
    return bookings.cancelBooking({ id: me.id, role: "coordinator" }, bookingId, refund);
  });
}

export async function rescheduleBookingForPatient(input: { bookingId: string; newSlotId: string }) {
  return run("coordinator", "rescheduleBookingForPatient", async (me) => {
    const { bookingId, newSlotId } = parse(z.object({ bookingId: id, newSlotId: id }), input);
    return bookings.rescheduleBooking({ id: me.id, role: "coordinator" }, bookingId, newSlotId);
  });
}

export async function recordOutcome(input: { bookingId: string; outcome: "completed" | "no_show" }) {
  return run("coordinator", "recordOutcome", async (me) => {
    const data = parse(z.object({ bookingId: id, outcome: z.enum(["completed", "no_show"]) }), input);
    return bookings.recordOutcome({ id: me.id, role: "coordinator" }, data.bookingId, data.outcome);
  });
}

/** The words someone types to find a patient stay out of the web address, so this is not a link. */
export async function findPatients(input: { find: string }) {
  return run("coordinator", "findPatients", async (me) => {
    const { find } = parse(z.object({ find: z.string().max(100) }), input);
    if (!(await withinLimit("find-patients", me.id, 300, 3600))) throw new AppError("TOO_MANY_REQUESTS");
    return people.patients(me.id, find);
  });
}

export async function changePatient(input: { id: string; details: MyDetailsInput }) {
  return run("coordinator", "changePatient", async (me) =>
    people.changePatient(me.id, parse(z.object({ id: z.string().min(1).max(100) }), input).id, input.details));
}

export async function recordClinicPayment(input: { bookingId: string; amountPaise: number; method: ClinicMethod; receivedOn: string }) {
  return run("coordinator", "recordClinicPayment", (me) => money.recordClinicPayment(me.id, input));
}

export async function removeClinicPayment(input: { id: string }) {
  return run("coordinator", "removeClinicPayment", async (me) => money.removeClinicPayment(me.id, parse(z.object({ id }), input).id));
}
