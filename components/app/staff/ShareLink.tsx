"use client";

import { useState } from "react";
import { field, outlineButton, primaryButton } from "../styles";

/** A private link to send. WhatsApp opens with the message written, and the admin chooses whom it goes to. */
export function ShareLink({ link, name }: { link: string; name: string }) {
  const [copied, setCopied] = useState(false);
  const message = `Hello ${name}, please fill in your profile for The Pause here. This link is only for you: ${link}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false); // The link can still be selected in the box.
    }
  }

  return (
    <>
      <p className="mb-4">Send it only to {name}. Anyone with the link can fill in the form.</p>
      <input readOnly aria-label="Private link" className={`${field} truncate`} value={link} onFocus={(e) => e.target.select()} />
      <div className="mt-5 flex flex-wrap gap-3">
        <a className={primaryButton} href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer">Send on WhatsApp</a>
        <button type="button" className={outlineButton} onClick={copy}>{copied ? "Copied" : "Copy link"}</button>
      </div>
      <p role="status" className="sr-only">{copied && "Link copied"}</p>
    </>
  );
}
