/** The page to open after login, only if it is a path on this site. */
export function safeNext(value: unknown): string | null {
  if (typeof value !== "string" || !/^\/(?![/\\])/.test(value)) return null;
  try {
    const url = new URL(value, "http://this-site.invalid");
    return url.origin === "http://this-site.invalid" ? url.pathname + url.search : null;
  } catch {
    return null;
  }
}
