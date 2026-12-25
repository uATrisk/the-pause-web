import type { ReactNode } from "react";
import { PendingLink } from "./PendingLink";

const row = "app-back -ml-1 flex min-h-11 w-fit cursor-pointer items-center gap-1.5 font-bold text-foreground active:opacity-60 disabled:opacity-50 sm:hidden";
const arrow = (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m14.5 5-7 7 7 7" />
  </svg>
);

/** The way back on a phone. It always stands in the same place, just above the title. */
export function BackLink({ href, name, children }: { href: string; /** The whole sentence for a screen reader. */ name?: string; children: ReactNode }) {
  return <PendingLink href={href} aria-label={name} className={`${row} relative`}>{arrow}{children}</PendingLink>;
}

/** The same for the steps of one form. */
export function BackButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return <button type="button" className={row} disabled={disabled} onClick={onClick}>{arrow}Back</button>;
}
