import "server-only";
import { cache } from "react";
import {
  confirmed, ONLINE_OPEN, siteContent, unconfirmed, type SiteContent, type SiteService, type SiteTeamMember,
} from "@/content/site";
import type { TherapistDto, TopicDto } from "@/lib/contracts";
import { isSiteIndexable } from "@/lib/env";
import { publicTherapists } from "./core/therapists";

/**
 * What the public pages show: the fixed facts from content/site.ts, with the real therapists and fees
 * from the admin page in place of the placeholders. While the site is being tested and nobody real is on it,
 * Our team shows the test profiles, marked as such. Their made-up fees never reach Services or Fees.
 * The pages are built ahead, and saving on the admin page builds them again (server/actions/therapists.ts).
 */
export const getSiteContent = cache(async (): Promise<SiteContent> => {
  // Without a database, `next build` still works and shows the placeholders.
  if (!process.env.DATABASE_URL) return siteContent;
  // A database that does not answer stops the build, so the pages that are already live stay as they are.
  const { topics, therapists } = await publicTherapists();
  if (therapists.length > 0) return withTherapists(siteContent, topics, therapists);
  if (isSiteIndexable() && process.env.NEXT_PHASE === "phase-production-build") {
    throw new Error("SITE_INDEXABLE=true needs at least one real therapist on the website. Add one on the admin page first.");
  }
  return siteContent;
});

/** An answer for patients while booking. As a topic of a therapist it says nothing. */
const NOT_SURE = "not-sure";

export function withTherapists(content: SiteContent, topics: TopicDto[], therapists: TherapistDto[]): SiteContent {
  const team = therapists.map((t, i): SiteTeamMember => ({
    slug: t.slug,
    name: t.name,
    isTest: t.isDemo,
    title: confirmed(t.title),
    photoUrl: t.photoUrl ? confirmed(t.photoUrl) : unconfirmed,
    qualifications: confirmed(t.qualifications),
    registration: t.registration ? confirmed(t.registration) : unconfirmed,
    bio: confirmed(t.bio),
    languages: confirmed(t.languages),
    topics: confirmed(topics.filter((topic) => topic.slug !== NOT_SURE && t.topicSlugs.includes(topic.slug)).map((topic) => topic.label)),
    eveningAvailability: unconfirmed,
    sessionMinutes: confirmed(t.sessionMinutes),
    fees: confirmed({ clinicPaise: t.feeClinicPaise, onlinePaise: ONLINE_OPEN ? t.feeOnlinePaise : null }),
    paperColour: content.team[i % content.team.length].paperColour,
  }));
  if (therapists.some((t) => t.isDemo)) return { ...content, team };
  const minutes = therapists.map((t) => t.sessionMinutes);
  const fees = therapists.flatMap((t) => [t.feeClinicPaise, ONLINE_OPEN ? t.feeOnlinePaise : null]).filter((fee) => fee !== null);
  const facts: Pick<SiteService, "sessionMinutes" | "feePaise"> = {
    sessionMinutes: confirmed({ from: Math.min(...minutes), to: Math.max(...minutes) }),
    feePaise: fees.length > 0 ? confirmed({ from: Math.min(...fees), to: Math.max(...fees) }) : unconfirmed,
  };
  return { ...content, team, services: content.services.map((service) => ({ ...service, ...facts })) };
}
