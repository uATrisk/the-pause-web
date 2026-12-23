import { loadEnvConfig } from "@next/env";
import { defineConfig } from "drizzle-kit";

loadEnvConfig(process.cwd());

export default defineConfig({
  schema: "./db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  // Migrations need Neon's direct address, not the pooled one.
  dbCredentials: { url: process.env.DATABASE_URL_DIRECT ?? "" },
});
