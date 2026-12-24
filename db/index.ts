import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { Pool } from "pg";
import { secureAddress } from "./connection";
import * as schema from "./schema";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

const cache = globalThis as unknown as { pausePool?: Pool };

function pool() {
  if (!cache.pausePool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is missing. Add it to .env.local.");
    cache.pausePool = new Pool({
      connectionString: secureAddress(connectionString),
      max: 5,
      idleTimeoutMillis: 10_000,
      // An unreachable database gives an error to show, instead of a page that never finishes.
      connectionTimeoutMillis: 15_000,
    });
    // Without this, a dropped idle connection would stop the server.
    cache.pausePool.on("error", () => console.error("[db] idle connection dropped"));
  }
  return cache.pausePool;
}

let instance: Db | undefined;

/** Connects on first use, so `next build` works without a database. */
export function getDb(): Db {
  instance ??= drizzle(pool(), { schema }) as unknown as Db;
  return instance;
}
