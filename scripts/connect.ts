import { loadEnvConfig } from "@next/env";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { secureAddress } from "../db/connection";
import * as schema from "../db/schema";

export function connect() {
  loadEnvConfig(process.cwd(), true);
  const connectionString = process.env.DATABASE_URL_DIRECT || process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("DATABASE_URL_DIRECT is missing. Add it to .env.local.");
    process.exit(1);
  }
  const pool = new Pool({ connectionString: secureAddress(connectionString), max: 1 });
  return { db: drizzle(pool, { schema }), close: () => pool.end() };
}
