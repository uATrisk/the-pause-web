import "server-only";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins";
import { getDb } from "@/db";
import * as schema from "@/db/schema";
import { sendLoginCode } from "@/server/core/email";
import { appUrl, ownVercelUrls } from "@/server/core/env";
import { logError } from "@/server/core/errors";
import { withinLimit } from "@/server/core/limits";

/** Requests whose code could not be emailed. Better Auth hides that failure and answers "sent". */
const unsent = new WeakSet<Request>();

function createAuth() {
  if (!process.env.BETTER_AUTH_SECRET) throw new Error("BETTER_AUTH_SECRET is missing.");
  return betterAuth({
    baseURL: appUrl(),
    trustedOrigins: ownVercelUrls(),
    secret: process.env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(getDb(), { provider: "pg", schema }),
    user: {
      additionalFields: {
        // input: false means nobody can choose their own role.
        role: { type: ["patient", "clinician", "coordinator"], defaultValue: "patient", input: false },
      },
    },
    session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
    rateLimit: { enabled: true, storage: "database", window: 60, max: 60 },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== "/email-otp/send-verification-otp") return;
        if (ctx.body?.type !== "sign-in") throw new APIError("BAD_REQUEST");
        const email = String(ctx.body?.email ?? "").trim().toLowerCase();
        // Per address, so changing network does not help someone flood an inbox.
        if (!(await withinLimit("login-code", email, 6, 3600))) {
          throw new APIError("TOO_MANY_REQUESTS", { message: "Too many codes requested. Try again in an hour." });
        }
      }),
      after: createAuthMiddleware(async (ctx) => {
        if (ctx.request && unsent.has(ctx.request)) throw new APIError("SERVICE_UNAVAILABLE");
      }),
    },
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: 600,
        allowedAttempts: 3,
        storeOTP: "hashed",
        rateLimit: { window: 60, max: 5 },
        async sendVerificationOTP({ email, otp }, ctx) {
          try {
            await sendLoginCode(email, otp);
          } catch (error) {
            logError("login-code", error);
            if (ctx?.request) unsent.add(ctx.request);
            throw error;
          }
        },
      }),
      nextCookies(), // must stay last
    ],
  });
}

let instance: ReturnType<typeof createAuth> | undefined;

/** Created on first use, so `next build` works without any keys. */
export function getAuth() {
  instance ??= createAuth();
  return instance;
}
