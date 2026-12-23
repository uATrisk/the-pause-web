import "server-only";
import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { usageCounter } from "@/db/schema";

/** Counts one use. Returns false once `max` is passed within the window. */
export async function withinLimit(name: string, who: string, max: number, windowSeconds: number) {
  const key = `${name}:${createHash("sha256").update(who).digest("hex")}`;
  const expired = sql`${usageCounter.windowStart} < now() - make_interval(secs => ${windowSeconds})`;
  const [row] = await getDb()
    .insert(usageCounter)
    .values({ key, windowStart: sql`now()`, count: 1 })
    .onConflictDoUpdate({
      target: usageCounter.key,
      set: {
        count: sql`case when ${expired} then 1 else ${usageCounter.count} + 1 end`,
        windowStart: sql`case when ${expired} then now() else ${usageCounter.windowStart} end`,
      },
    })
    .returning({ count: usageCounter.count });
  return row.count <= max;
}
