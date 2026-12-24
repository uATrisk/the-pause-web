import { isSiteIndexable } from "@/lib/env";
import { llmsText } from "@/lib/seo";
import { getSiteContent } from "@/server/site-content";

export const dynamic = "force-static";

export async function GET() {
  if (!isSiteIndexable()) return new Response("Not found", { status: 404 });
  return new Response(llmsText(await getSiteContent()), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
