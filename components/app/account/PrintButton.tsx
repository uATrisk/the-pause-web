"use client";

import { primaryButton } from "../styles";

/** The print window of a phone or laptop can also save a PDF. */
export function PrintButton() {
  return <button type="button" className={primaryButton} onClick={() => window.print()}>Print or save as PDF</button>;
}
