import type { AccountDto } from "@/lib/contracts";
import { logError } from "@/server/core/errors";
import { viewer } from "@/server/viewer";

/** Who is logged in, for the header of the public pages. Those are the same file for everyone, so they have to ask. */
export async function GET() {
  const headers = { "Cache-Control": "private, no-store" };
  try {
    const current = await viewer();
    const account: AccountDto | null = current && { fullName: current.fullName, email: current.email, areas: current.areas };
    return Response.json({ account }, { headers });
  } catch (error) {
    logError("me", error);
    return Response.json({ error: "Could not check the login." }, { status: 500, headers });
  }
}
