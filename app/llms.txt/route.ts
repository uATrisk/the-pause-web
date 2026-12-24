import { isSiteIndexable } from "@/lib/env";
import { llmsText } from "@/lib/seo";

export const dynamic = "force-static";

export function GET() {
  if (!isSiteIndexable()) return new Response("Not found", { status: 404 });
  return new Response(llmsText(), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
