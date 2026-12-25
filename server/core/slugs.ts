/** A short web name that nobody else has: "priya-sharma", "priya-sharma-2". */
export function freshSlug(name: string, taken: Iterable<string>, empty: string) {
  const start = name.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || empty;
  const used = new Set(taken);
  let slug = start;
  for (let n = 2; used.has(slug); n++) slug = `${start}-${n}`;
  return slug;
}
