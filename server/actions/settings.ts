"use server";
import { z } from "zod";
import type { ClinicFacts } from "@/lib/contracts";
import * as clinic from "@/server/core/clinic";
import { parse } from "@/server/core/errors";
import { refreshPublicPages } from "@/server/public-pages";
import { run } from "@/server/run";

const slug = z.string().min(1).max(60);

/** Every change here can be on a public page, so those are made again. */
function save<T>(name: string, work: (actorId: string) => Promise<T>) {
  return run("coordinator", name, async (me) => {
    const result = await work(me.id);
    refreshPublicPages();
    return result;
  });
}

export async function saveContact(input: Pick<ClinicFacts, "street" | "city" | "state" | "postcode" | "mapsLink" | "phone">) {
  return save("saveContact", (me) => clinic.saveClinic(me, "contact", input));
}

export async function saveHours(input: Pick<ClinicFacts, "hours" | "paymentMethods">) {
  return save("saveHours", (me) => clinic.saveClinic(me, "hours", input));
}

export async function saveRule(input: Pick<ClinicFacts, "changeHours" | "maxMoves">) {
  return save("saveRule", (me) => clinic.saveClinic(me, "rule", input));
}

export async function saveWords(input: Pick<ClinicFacts, "ownWords">) {
  return save("saveWords", (me) => clinic.saveClinic(me, "words", input));
}

export async function addTopic(input: { label: string }) {
  return save("addTopic", (me) => clinic.addTopic(me, input));
}

export async function renameTopic(input: { slug: string; label: string }) {
  return save("renameTopic", (me) => clinic.renameTopic(me, parse(z.object({ slug }), input).slug, input));
}

export async function hideTopic(input: { slug: string; hidden: boolean }) {
  return save("hideTopic", (me) => {
    const data = parse(z.object({ slug, hidden: z.boolean() }), input);
    return clinic.hideTopic(me, data.slug, data.hidden);
  });
}

export async function deleteTopic(input: { slug: string }) {
  return save("deleteTopic", (me) => clinic.deleteTopic(me, parse(z.object({ slug }), input).slug));
}

export async function moveTopic(input: { slug: string; by: -1 | 1 }) {
  return save("moveTopic", (me) => {
    const data = parse(z.object({ slug, by: z.union([z.literal(-1), z.literal(1)]) }), input);
    return clinic.moveTopic(me, data.slug, data.by);
  });
}
