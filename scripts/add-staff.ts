/**
 * Gives someone staff access.
 *   npm run staff:add -- <email> coordinator
 *   npm run staff:add -- <email> clinician <therapist-slug>
 * "coordinator" is the admin of the clinic. Everything else can be done on the admin page.
 * An admin stays an admin when they are also linked to a therapist.
 */
import { and, eq, ne, sql } from "drizzle-orm";
import { therapist, user } from "../db/schema";
import { connect } from "./connect";

async function main() {
  const [rawEmail, role, slug] = process.argv.slice(2);
  const email = rawEmail?.trim().toLowerCase();
  if (!email?.includes("@") || (role !== "coordinator" && role !== "clinician") || (role === "clinician" && !slug)) {
    console.error("Use: npm run staff:add -- <email> coordinator\n or: npm run staff:add -- <email> clinician <therapist-slug>");
    process.exit(1);
  }
  const { db, close } = connect();
  await db.transaction(async (tx) => {
    const [row] = await tx.insert(user)
      .values({ id: crypto.randomUUID(), email, name: "", emailVerified: true, role })
      .onConflictDoUpdate({
        target: user.email,
        set: { role: role === "coordinator" ? role : sql`case when ${user.role} = 'coordinator' then 'coordinator' else ${role} end` },
      })
      .returning({ id: user.id });
    if (role === "clinician") {
      const [other] = await tx.select({ slug: therapist.slug }).from(therapist)
        .where(and(eq(therapist.userId, row.id), ne(therapist.slug, slug)));
      if (other) throw new Error(`This email already belongs to the therapist "${other.slug}". Use another email.`);
      const linked = await tx.update(therapist).set({ userId: row.id })
        .where(eq(therapist.slug, slug)).returning({ id: therapist.id });
      if (linked.length === 0) throw new Error(`No therapist has the slug "${slug}".`);
    }
  });
  console.log(role === "coordinator" ? "Done. This person is now the admin." : "Done. This person can now open this therapist's schedule.");
  await close();
}

main().catch((error) => {
  console.error("Failed:", error instanceof Error ? error.message : "unknown error");
  process.exit(1);
});
