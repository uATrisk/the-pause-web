"use server";
import { z } from "zod";
import type { ApproveApplicationInput, SaveApplicationInput } from "@/lib/contracts";
import * as applications from "@/server/core/applications";
import { AppError, parse } from "@/server/core/errors";
import { withinLimit } from "@/server/core/limits";
import { refreshPublicPages } from "@/server/public-pages";
import { run, runOpen } from "@/server/run";

const id = z.uuid();

/** The only one here that needs no login. The private link is the key. */
export async function saveApplication(input: SaveApplicationInput) {
  return runOpen("saveApplication", async () => {
    if (!(await withinLimit("therapist-form", applications.inviteOf(input?.token), 120, 3600))) throw new AppError("TOO_MANY_REQUESTS");
    return applications.saveApplication(input);
  });
}

export async function inviteTherapist(input: { name: string }) {
  return run("coordinator", "inviteTherapist", (me) => applications.inviteTherapist(me.id, input.name));
}

export async function approveApplication(input: ApproveApplicationInput) {
  return run("coordinator", "approveApplication", async (me) => {
    const rest = parse(z.object({ id, email: z.string().max(200), isDemo: z.boolean(), show: z.boolean() }), input);
    const result = await applications.approveApplication(me.id, { ...rest, therapist: input.therapist });
    refreshPublicPages();
    return result;
  });
}

export async function returnApplication(input: { id: string; note: string }) {
  return run("coordinator", "returnApplication", async (me) =>
    applications.returnApplication(me.id, parse(z.object({ id }), input).id, input.note));
}

export async function closeApplication(input: { id: string }) {
  return run("coordinator", "closeApplication", async (me) => applications.closeApplication(me.id, parse(z.object({ id }), input).id));
}
