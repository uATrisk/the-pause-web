import { NOT_SURE } from "@/lib/contracts";

/** How many of the chosen topics this therapist helps with. */
export const helpsWith = (t: { topicSlugs: string[] }, chosen: string[]) =>
  chosen.filter((slug) => slug !== NOT_SURE && t.topicSlugs.includes(slug)).length;

/** Whether this therapist fits at all. Everyone can take "Something else, or not sure". */
export const helps = (t: { topicSlugs: string[] }, chosen: string[]) =>
  chosen.includes(NOT_SURE) || helpsWith(t, chosen) > 0;

/** Those who fit, with the ones who help with most of the topics first. Equal ones keep the clinic's order. */
export function suited<T extends { topicSlugs: string[] }>(therapists: T[], chosen: string[]): T[] {
  return therapists.filter((t) => helps(t, chosen)).sort((a, b) => helpsWith(b, chosen) - helpsWith(a, chosen));
}
