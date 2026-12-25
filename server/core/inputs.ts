import { z } from "zod";
import { tidyName } from "@/lib/tidy";

/** Checks that several forms share. */

export const indianPhone = z.string()
  .transform((v) => v.replace(/[\s()-]/g, ""))
  .pipe(z.string().regex(/^(\+?91|0)?[6-9]\d{9}$/, "Enter a 10-digit Indian mobile number."))
  .transform((v) => `+91${v.slice(-10)}`);

export const typed = (max: number, message: string) => z.string().trim().min(1, message).max(max, "This is too long.");

export const personName = (message: string) => z.string().transform(tidyName).pipe(typed(100, message));

export const mustBeTrue = (message: string) => z.literal(true, { error: message });
