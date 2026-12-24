/**
 * Adds MADE-UP data for testing: topics, two test therapists, evening slots and
 * two test staff logins. Safe to run again. It stops if a real therapist exists.
 */
import { eq } from "drizzle-orm";
import { slot, therapist, therapistTopic, topic, user } from "../db/schema";
import { GAP_MINUTES, SLOT_WINDOW_DAYS } from "../lib/policy";
import { connect } from "./connect";

const TOPICS = [
  ["work-stress", "Stress at work"],
  ["burnout", "Burnout"],
  ["worry", "Worry or anxiety"],
  ["low-mood", "Low mood"],
  ["sleep", "Trouble sleeping"],
  ["not-sure", "Something else, or not sure"],
] as const;

const PEOPLE = [
  { slug: "test-therapist-a", name: "Test Therapist A", feeClinicPaise: 11_100, feeOnlinePaise: 10_100,
    topics: ["work-stress", "burnout", "worry", "not-sure"], login: "clinician@example.com" },
  { slug: "test-therapist-b", name: "Test Therapist B", feeClinicPaise: 22_200, feeOnlinePaise: null,
    topics: ["worry", "low-mood", "sleep", "not-sure"], login: null },
];

// As far ahead as patients can book.
const DAYS = SLOT_WINDOW_DAYS;
const EVENING = ["18:30", "19:45", "21:00"];

async function main() {
  const { db, close } = connect();
  const real = await db.select({ id: therapist.id }).from(therapist).where(eq(therapist.isDemo, false)).limit(1);
  if (real.length > 0) {
    console.error("This database has real therapists. Test data was not added.");
    await close();
    process.exit(1);
  }

  const account = async (email: string, role: "clinician" | "coordinator") => {
    const [row] = await db.insert(user)
      .values({ id: crypto.randomUUID(), email, name: "Test staff", emailVerified: true, role })
      .onConflictDoUpdate({ target: user.email, set: { role } })
      .returning({ id: user.id });
    return row.id;
  };
  await account("coordinator@example.com", "coordinator");

  for (const [i, [slug, label]] of TOPICS.entries()) {
    await db.insert(topic).values({ slug, label, displayOrder: i })
      .onConflictDoUpdate({ target: topic.slug, set: { label, displayOrder: i } });
  }
  const topics = await db.select().from(topic);

  let slots = 0;
  for (const [i, { topics: slugs, login, ...person }] of PEOPLE.entries()) {
    const values = {
      ...person,
      title: "Made-up test profile",
      qualifications: "Placeholder. Not a real person.",
      bio: "This profile is only for testing the website.",
      languages: ["English", "Hindi"],
      sessionMinutes: 50,
      isDemo: true,
      published: true,
      displayOrder: i,
    };
    // Only for a new profile. Running this again keeps a login that was linked with staff:add.
    const userId = login ? await account(login, "clinician") : null;
    const [t] = await db.insert(therapist).values({ ...values, userId })
      .onConflictDoUpdate({ target: therapist.slug, set: values }).returning();
    await db.insert(therapistTopic)
      .values(topics.filter((x) => slugs.includes(x.slug)).map((x) => ({ therapistId: t.id, topicId: x.id })))
      .onConflictDoNothing();

    for (let day = 1; day <= DAYS; day++) {
      const date = new Date(Date.now() + 5.5 * 3_600_000 + day * 86_400_000).toISOString().slice(0, 10);
      const added = await db.insert(slot).values(EVENING.map((time, n) => {
        const startsAt = new Date(`${date}T${time}:00+05:30`);
        const endsAt = new Date(startsAt.getTime() + t.sessionMinutes * 60_000);
        return {
          therapistId: t.id, startsAt, endsAt,
          blockedUntil: new Date(endsAt.getTime() + GAP_MINUTES * 60_000),
          format: t.feeOnlinePaise !== null && n === 2 ? ("online" as const) : ("clinic" as const),
        };
      })).onConflictDoNothing().returning({ id: slot.id });
      slots += added.length;
    }
  }
  console.log(`Test data is ready: ${TOPICS.length} topics, ${PEOPLE.length} test therapists, ${slots} new slots.`);
  console.log("Test staff logins: coordinator@example.com, clinician@example.com");
  await close();
}

main().catch((error) => {
  console.error("Seeding failed:", error instanceof Error ? error.message : "unknown error");
  process.exit(1);
});
