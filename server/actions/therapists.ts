"use server";
import { z } from "zod";
import type { TherapistInput } from "@/lib/contracts";
import { parse } from "@/server/core/errors";
import * as edits from "@/server/core/profile-edits";
import * as therapists from "@/server/core/therapists";
import { refreshPublicPages } from "@/server/public-pages";
import { run } from "@/server/run";

const id = z.uuid();

export async function addTherapist(input: { therapist: TherapistInput; isDemo: boolean }) {
  return run("coordinator", "addTherapist", async (me) => {
    const { isDemo } = parse(z.object({ isDemo: z.boolean() }), input);
    return therapists.addTherapist(me.id, input.therapist, isDemo);
  });
}

export async function changeTherapist(input: { id: string; therapist: TherapistInput }) {
  return run("coordinator", "changeTherapist", async (me) => {
    const result = await therapists.changeTherapist(me.id, parse(z.object({ id }), input).id, input.therapist);
    refreshPublicPages();
    return result;
  });
}

export async function showTherapist(input: { id: string; shown: boolean }) {
  return run("coordinator", "showTherapist", async (me) => {
    const data = parse(z.object({ id, shown: z.boolean() }), input);
    const result = await therapists.showTherapist(me.id, data.id, data.shown);
    refreshPublicPages();
    return result;
  });
}

export async function setTestTherapist(input: { id: string; isDemo: boolean }) {
  return run("coordinator", "setTestTherapist", async (me) => {
    const data = parse(z.object({ id, isDemo: z.boolean() }), input);
    const result = await therapists.setTest(me.id, data.id, data.isDemo);
    refreshPublicPages();
    return result;
  });
}

export async function setTherapistLogin(input: { id: string; email: string }) {
  return run("coordinator", "setTherapistLogin", async (me) =>
    therapists.setTherapistLogin(me.id, parse(z.object({ id }), input).id, input.email));
}

export async function removeTherapistLogin(input: { id: string }) {
  return run("coordinator", "removeTherapistLogin", async (me) =>
    therapists.removeTherapistLogin(me.id, parse(z.object({ id }), input).id));
}

/** `seen` is when the changes on the admin's screen were sent, so nobody approves something they have not read. */
const decision = z.object({ id, seen: z.iso.datetime() });

export async function approveProfile(input: { id: string; seen: string }) {
  return run("coordinator", "approveProfile", async (me) => {
    const data = parse(decision, input);
    const result = await edits.approveEdit(me.id, data.id, data.seen);
    refreshPublicPages();
    return result;
  });
}

export async function returnProfile(input: { id: string; seen: string; note: string }) {
  return run("coordinator", "returnProfile", async (me) => {
    const data = parse(decision, input);
    return edits.returnEdit(me.id, data.id, data.seen, input.note);
  });
}
