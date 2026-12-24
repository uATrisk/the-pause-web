import { logError } from "@/server/core/errors";
import { therapistJpeg } from "@/server/core/therapists";
import { viewer } from "@/server/viewer";

/** A therapist's photo. While the profile is not on the website, only the admin can see it. */
export async function GET(_: Request, { params }: RouteContext<"/therapist-photos/[id]">) {
  const { id } = await params;
  try {
    const shown = await therapistJpeg(id, false);
    if (shown) return picture(shown, "public, max-age=3600");
    const hidden = (await viewer())?.areas.includes("coordinator") ? await therapistJpeg(id, true) : null;
    if (hidden) return picture(hidden, "private, no-store");
    return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    logError("therapist-photo", error);
    return new Response("Not found", { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}

function picture(jpeg: Buffer, cache: string) {
  return new Response(new Uint8Array(jpeg), { headers: { "Content-Type": "image/jpeg", "Cache-Control": cache } });
}
