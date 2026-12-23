const siteIndexable = process.env.SITE_INDEXABLE === "true";

export function isSiteIndexable(): boolean {
  return siteIndexable;
}

export const defaultRobots = siteIndexable
  ? { index: true, follow: true }
  : { index: false, follow: false };
