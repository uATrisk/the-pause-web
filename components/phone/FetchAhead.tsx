"use client";

import { useEffect } from "react";

/** The way out of the public pages. Both hold nothing private. */
const RULES = JSON.stringify({ prefetch: [{ urls: ["/book", "/login"], eagerness: "moderate" }] });

/**
 * Chrome gets these two pages just before they are tapped. Safari does not wait for a tap: it would get both each
 * time a public page opens, and on an address without https it writes an error for each. So only browsers that can
 * also prepare a whole page ahead, which are the ones that wait, are told about them.
 */
export function FetchAhead() {
  useEffect(() => {
    if (!("prerendering" in document)) return;
    const rules = document.createElement("script");
    rules.type = "speculationrules";
    rules.textContent = RULES;
    document.body.append(rules);
    return () => rules.remove();
  }, []);
  return null;
}
