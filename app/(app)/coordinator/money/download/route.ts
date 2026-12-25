import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { AppError, logError } from "@/server/core/errors";
import { moneyCsv } from "@/server/core/money";
import { viewerAs } from "@/server/viewer";

/** The same numbers as on the Money page, as a file for Excel or Google Sheets. Only the admin. */
export async function GET(request: NextRequest) {
  const ask = request.nextUrl.searchParams;
  const sheet = ask.get("sheet") === "therapists" ? "therapists" : "payments";
  const [from, to] = [ask.get("from") ?? "", ask.get("to") ?? ""];
  let file: string;
  try {
    const me = await viewerAs("coordinator");
    file = await moneyCsv(me.id, { from, to }, sheet);
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_SIGNED_IN") redirect("/login");
    if (error instanceof AppError) return new Response("Not available", { status: error.code === "INVALID_INPUT" ? 400 : 403 });
    logError("money download", error);
    return new Response("Not available", { status: 500 });
  }
  return new Response(file, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="the-pause-${sheet}-${from}-to-${to}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
