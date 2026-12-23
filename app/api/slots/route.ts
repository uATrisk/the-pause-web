import type { NextRequest } from "next/server";
import { logError } from "@/server/core/errors";
import { openSlots } from "@/server/core/slots";

export async function GET(request: NextRequest) {
  const headers = { "Cache-Control": "no-store" };
  const slug = request.nextUrl.searchParams.get("therapist") ?? "";
  try {
    const slots = await openSlots(slug);
    if (!slots) return Response.json({ error: "Therapist not found." }, { status: 404, headers });
    return Response.json({ slots }, { headers });
  } catch (error) {
    logError("slots", error);
    return Response.json({ error: "Could not load times." }, { status: 500, headers });
  }
}
