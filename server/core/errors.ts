import type { ActionResult, ErrorCode } from "@/lib/contracts";
import { z } from "zod";

const MESSAGES: Record<ErrorCode, string> = {
  NOT_SIGNED_IN: "Please log in to continue.",
  NOT_ALLOWED: "Your account cannot do this.",
  NOT_FOUND: "We could not find that.",
  INVALID_INPUT: "Please check the highlighted fields.",
  SLOT_TAKEN: "That time is no longer available. Please choose another one.",
  FEE_CHANGED: "The fee for this session has changed. You have not paid.",
  BOOKING_CLASH: "You already have a session at that time.",
  TOO_LATE: "It is too close to the session to do this online. Please contact the clinic.",
  LIMIT_REACHED: "This booking cannot be moved online again. Please contact the clinic.",
  WRONG_STATE: "This is not possible for this booking any more.",
  TOO_EARLY: "Your session link opens 15 minutes before the start time.",
  LINK_NOT_READY: "Your session link is not ready yet. Please contact the clinic.",
  PAYMENT_NOT_VERIFIED: "We could not verify this payment. If money left your account, please contact the clinic.",
  PAYMENT_UNAVAILABLE: "The payment service did not answer. Please try again in a moment.",
  SLOT_OVERLAP: "One of these times overlaps another slot. Nothing was saved.",
  TOO_MANY_REQUESTS: "Too many attempts. Please wait a while and try again.",
  SERVER_ERROR: "Something went wrong. Please try again.",
};

export class AppError extends Error {
  constructor(
    public code: ErrorCode,
    public fields?: Record<string, string>,
    message?: string,
  ) {
    super(message ?? MESSAGES[code]);
  }
}

/** The Postgres error code, looking inside Drizzle's wrapper. */
export function pgCode(error: unknown): string | undefined {
  let current = error as { code?: unknown; cause?: unknown } | undefined;
  for (let i = 0; current && i < 4; i++) {
    if (typeof current.code === "string") return current.code;
    current = current.cause as typeof current;
  }
  return undefined;
}

/**
 * Logs only the kind of error. Database errors carry the values that were
 * being saved, which can be private health information.
 */
export function logError(where: string, error: unknown) {
  const name = error instanceof Error ? error.constructor.name : typeof error;
  console.error(`[${where}] ${name} ${pgCode(error) ?? ""}`.trim());
}

export function toFailure(where: string, error: unknown): ActionResult<never> {
  if (error instanceof AppError) {
    return {
      ok: false,
      error: {
        code: error.code,
        message: error.message,
        ...(error.fields ? { fields: error.fields } : {}),
      },
    };
  }
  logError(where, error);
  return { ok: false, error: { code: "SERVER_ERROR", message: MESSAGES.SERVER_ERROR } };
}

export function parse<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) {
    fields[issue.path.join(".") || "form"] ??= issue.message;
  }
  throw new AppError("INVALID_INPUT", fields);
}
