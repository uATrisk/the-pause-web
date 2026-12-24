/**
 * Everything that must pass before publishing. It all runs on a separate database called pause_tests,
 * on the same server as the website's database, so the clinic's own data is never touched.
 *   npm run check
 *   npm run test:e2e      only the browser tests, on the last build
 */
import { spawnSync } from "node:child_process";
import { loadEnvConfig } from "@next/env";
import { Client } from "pg";
import { secureAddress } from "../db/connection";

const TEST_DATABASE = "pause_tests";

const onTests = (address: string) => {
  const url = new URL(address);
  url.pathname = `/${TEST_DATABASE}`;
  return url.toString();
};

/** The settings for every step, with the test database in place of the website's own. */
async function testSettings(): Promise<NodeJS.ProcessEnv> {
  const env = { ...process.env }; // the steps read the rest of .env.local themselves
  loadEnvConfig(process.cwd(), true);
  const website = process.env.DATABASE_URL_DIRECT || process.env.DATABASE_URL;
  if (!website) throw new Error("DATABASE_URL_DIRECT is missing. Add it to .env.local.");
  const client = new Client({ connectionString: secureAddress(website) });
  await client.connect();
  try {
    const { rowCount } = await client.query("select 1 from pg_database where datname = $1", [TEST_DATABASE]);
    if (!rowCount) {
      await client.query(`create database ${TEST_DATABASE}`);
      console.log("Made a separate database for the tests.");
    }
  } finally {
    await client.end();
  }
  return { ...env, DATABASE_URL: onTests(process.env.DATABASE_URL || website), DATABASE_URL_DIRECT: onTests(website) };
}

async function main() {
  const [only, ...rest] = process.argv.slice(2);
  const env = await testSettings();
  const steps = [
    ["npm", "run", "db:migrate"],
    ["npm", "run", "db:seed"],
    ...(only === "e2e" ? [] : ["lint", "typecheck", "build", "test:unit"].map((step) => ["npm", "run", step])),
    ["npx", "playwright", "test", ...rest],
  ];
  for (const [command, ...args] of steps) {
    const { status } = spawnSync(command, args, { env, stdio: "inherit" });
    if (status !== 0) process.exit(status ?? 1);
  }
}

main().catch((error) => {
  // Only the kind of problem. A connection error can carry the database's address.
  console.error("Failed:", error?.code ?? (error instanceof Error ? error.message : "unknown error"));
  process.exit(1);
});
