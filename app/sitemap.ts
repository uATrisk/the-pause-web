import type { MetadataRoute } from "next";
import { isSiteIndexable } from "@/lib/env";
import { PUBLIC_PAGES, SITE_URL } from "@/lib/seo";

/** Public pages only, and none until the site may be found. */
export default function sitemap(): MetadataRoute.Sitemap {
  if (!isSiteIndexable()) return [];
  return Object.values(PUBLIC_PAGES).map(({ path }) => ({ url: `${SITE_URL}${path}` }));
}
