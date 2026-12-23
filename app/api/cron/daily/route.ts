import { createHash, timingSafeEqual } from "node:crypto";
import { expireOldHolds, queueReminders } from "@/server/core/bookings";
import { sendQueuedEmails } from "@/server/core/email";
import { logError } from "@/server/core/errors";
import { processRefunds, reconcilePayments } from "@/server/core/payments";

export const maxDuration = 60;

function allowed(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(request.headers.get("authorization") ?? ""), digest(`Bearer ${secret}`));
}

/** Runs once a day. Each step is independent, so one failure never stops the rest. */
export async function GET(request: Request) {
  if (!allowed(request)) return new Response("Not allowed", { status: 401 });
  const failed: string[] = [];
  const steps: [string, () => Promise<unknown>][] = [
    ["reconcile", reconcilePayments],
    ["holds", expireOldHolds],
    ["refunds", () => processRefunds()],
    ["reminders", queueReminders],
    ["emails", () => sendQueuedEmails(100)],
  ];
  for (const [name, step] of steps) {
    try {
      await step();
    } catch (error) {
      failed.push(name);
      logError(`cron ${name}`, error);
    }
  }
  return Response.json({ ok: failed.length === 0, failed }, { status: failed.length ? 500 : 200 });
}
