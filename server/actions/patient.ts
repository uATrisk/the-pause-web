"use server";
import { z } from "zod";
import type { ConfirmPaymentInput, IntakeInput, MyDetailsInput, StartBookingInput } from "@/lib/contracts";
import * as bookings from "@/server/core/bookings";
import { AppError, parse } from "@/server/core/errors";
import { withinLimit } from "@/server/core/limits";
import * as payments from "@/server/core/payments";
import { run } from "@/server/run";

const id = z.uuid();
const short = z.string().min(1).max(200);

export async function startBooking(input: StartBookingInput) {
  return run("patient", "startBooking", async (me) => {
    if (!(await withinLimit("start-booking", me.id, 20, 3600))) throw new AppError("TOO_MANY_REQUESTS");
    return bookings.startBooking(me, input);
  });
}

export async function saveMyDetails(input: MyDetailsInput) {
  return run("patient", "saveMyDetails", async (me) => {
    if (!(await withinLimit("my-details", me.id, 20, 3600))) throw new AppError("TOO_MANY_REQUESTS");
    await bookings.saveDetails(me.id, input);
  });
}

export async function resumePayment(input: { bookingId: string }) {
  return run("patient", "resumePayment", async (me) => {
    const { bookingId } = parse(z.object({ bookingId: id }), input);
    return bookings.resumePayment(me, bookingId);
  });
}

export async function confirmPayment(input: ConfirmPaymentInput) {
  return run("patient", "confirmPayment", async (me) =>
    payments.confirmPayment(me.id, parse(
      z.object({ bookingId: id, orderId: short, paymentId: short, signature: short }), input,
    )));
}

export async function cancelBooking(input: { bookingId: string }) {
  return run("patient", "cancelBooking", async (me) => {
    const { bookingId } = parse(z.object({ bookingId: id }), input);
    return bookings.cancelBooking({ id: me.id, role: "patient" }, bookingId);
  });
}

export async function rescheduleBooking(input: { bookingId: string; newSlotId: string }) {
  return run("patient", "rescheduleBooking", async (me) => {
    const { bookingId, newSlotId } = parse(z.object({ bookingId: id, newSlotId: id }), input);
    return bookings.rescheduleBooking({ id: me.id, role: "patient" }, bookingId, newSlotId);
  });
}

export async function setAudioOnly(input: { bookingId: string; audioOnly: boolean }) {
  return run("patient", "setAudioOnly", async (me) => {
    const { bookingId, audioOnly } = parse(z.object({ bookingId: id, audioOnly: z.boolean() }), input);
    if (!(await withinLimit("audio-only", me.id, 30, 3600))) throw new AppError("TOO_MANY_REQUESTS");
    return bookings.setAudioOnly({ id: me.id, role: "patient" }, bookingId, audioOnly);
  });
}

export async function submitIntake(input: { bookingId: string; intake: IntakeInput }) {
  return run("patient", "submitIntake", async (me) => {
    const { bookingId } = parse(z.object({ bookingId: id }), input);
    return bookings.submitIntake(me.id, bookingId, input.intake);
  });
}

export async function joinSession(input: { bookingId: string; city: string; isInIndia: boolean }) {
  return run("patient", "joinSession", async (me) => bookings.joinSession(me.id, input));
}
