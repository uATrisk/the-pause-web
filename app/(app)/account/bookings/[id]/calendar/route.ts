import { CLINIC_STREET_ADDRESS } from "@/content/site";
import { calendarEntry } from "@/lib/calendar";
import { appUrl } from "@/server/core/env";
import { getMyBooking } from "@/server/queries";

/** The patient's own confirmed session as a file that phones and laptops add to their calendar. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const booking = await getMyBooking((await params).id);
  if (booking?.status !== "confirmed") return new Response("Not found", { status: 404 });
  const entry = calendarEntry(booking, CLINIC_STREET_ADDRESS, `${appUrl()}/account`, new Date().toISOString());
  return new Response(entry, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="appointment.ics"',
      "Cache-Control": "private, no-store",
    },
  });
}
