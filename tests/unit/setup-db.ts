import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { drizzle as drizzleLite } from "drizzle-orm/pglite";
import { Pool } from "pg";
import type { Db } from "@/db";
import * as schema from "@/db/schema";

/**
 * A fresh database for the tests, running inside the test process. Set
 * TEST_DATABASE_URL to a local Postgres to test real parallel connections.
 * It is wiped each time, so only a database on this computer is accepted.
 */
export async function createTestDb(): Promise<{ db: Db; close: () => Promise<void> }> {
  const migrations = readdirSync("drizzle").filter((f) => f.endsWith(".sql")).sort()
    .map((f) => readFileSync(`drizzle/${f}`, "utf8")).join("\n");
  const url = process.env.TEST_DATABASE_URL;
  if (url) {
    if (!["localhost", "127.0.0.1"].includes(new URL(url).hostname)) {
      throw new Error("TEST_DATABASE_URL must be on this computer.");
    }
    const pool = new Pool({ connectionString: url, max: 10 });
    await pool.query("drop schema public cascade; create schema public");
    await pool.query(migrations);
    return { db: drizzlePg(pool, { schema }) as unknown as Db, close: () => pool.end() };
  }
  const client = await PGlite.create({ extensions: { btree_gist } });
  await client.exec(migrations);
  return { db: drizzleLite(client, { schema }) as unknown as Db, close: () => client.close() };
}
