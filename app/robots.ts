import type { MetadataRoute } from "next";
import { isSiteIndexable } from "@/lib/env";
import { SITE_URL } from "@/lib/seo";

/**
 * Hidden and private pages are not listed here on purpose. They tell search engines "noindex"
 * (see next.config.ts), and a page that is blocked here could never deliver that message.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    ...(isSiteIndexable() && { sitemap: `${SITE_URL}/sitemap.xml` }),
  };
}
