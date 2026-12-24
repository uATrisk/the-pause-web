import "server-only";
import { after } from "next/server";
import type { ActionResult, CurrentUserDto, UserRole } from "@/lib/contracts";
import { sendQueuedEmails } from "./core/email";
import { logError, toFailure } from "./core/errors";
import { viewerAs } from "./viewer";

/** For the few actions that need no login. The work itself checks who may do it. */
export async function runOpen<T>(name: string, work: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await work() };
  } catch (error) {
    return toFailure(name, error);
  }
}

/** Every other action goes through here: check the role, do the work, never throw. */
export async function run<T>(
  role: UserRole,
  name: string,
  work: (user: CurrentUserDto) => Promise<T>,
): Promise<ActionResult<T>> {
  try {
    const data = await work(await viewerAs(role));
    return { ok: true, data };
  } catch (error) {
    return toFailure(name, error);
  } finally {
    // Emails go out after the answer, so the screen never waits for them.
    after(() => sendQueuedEmails().catch((error) => logError("email", error)));
  }
}
