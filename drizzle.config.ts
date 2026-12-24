import { loadEnvConfig } from "@next/env";
import { defineConfig } from "drizzle-kit";
import { secureAddress } from "./db/connection";

loadEnvConfig(process.cwd());

export default defineConfig({
  schema: "./db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  // Migrations need Neon's direct address, not the pooled one.
  dbCredentials: { url: secureAddress(process.env.DATABASE_URL_DIRECT ?? "") },
});
