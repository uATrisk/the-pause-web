"use server";
import { z } from "zod";
import type { BookForPatientInput, CreateSlotsInput } from "@/lib/contracts";
import * as bookings from "@/server/core/bookings";
import { parse } from "@/server/core/errors";
import * as slots from "@/server/core/slots";
import { run } from "@/server/run";

const id = z.uuid();

export async function createSlots(input: CreateSlotsInput) {
  return run("coordinator", "createSlots", async () => slots.createSlots(input));
}

export async function removeSlot(input: { slotId: string }) {
  return run("coordinator", "removeSlot", async () =>
    slots.removeSlot(parse(z.object({ slotId: id }), input).slotId));
}

export async function changeSlot(input: { slotId: string; date: string; time: string }) {
  return run("coordinator", "changeSlot", async () => slots.changeSlot(input));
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
