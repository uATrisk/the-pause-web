"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { AccountDto, UserRole } from "@/lib/contracts";
import { useLogout } from "./useLogout";
import "./account-menu.css";

/** In this order, and only the ones this login can open. The server checks again on every page. */
const PLACES: { area: UserRole; href: string; label: string }[] = [
  { area: "patient", href: "/account", label: "My profile" },
  { area: "clinician", href: "/clinician", label: "My schedule" },
  { area: "coordinator", href: "/coordinator", label: "Admin" },
];
/** Until the server has answered. /login sends someone who is logged in to the right place. */
const WAITING = [{ area: null, href: "/login", label: "My profile" }];

/** The profile icon at the top of every page for someone who is logged in, on the public pages and in the app. */
export function AccountMenu({ account, current = null }: {
  account: AccountDto | null;
  /** The area that is open now. */
  current?: UserRole | null;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const { busy, words, logOut } = useLogout();

  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("click", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("click", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const places = account ? PLACES.filter(({ area }) => account.areas.includes(area)) : WAITING;
  return (
    <div ref={root} className="account">
      <button
        ref={button} type="button" className="account-button" aria-label="My account" aria-expanded={open} aria-controls="account-menu"
        onClick={() => setOpen(!open)}
      >
        <svg viewBox="0 0 40 40" aria-hidden="true">
          <path className="account-body" d="M8.6 33.4C8.9 26.2 13 22.6 19.8 22.5C26.9 22.4 31.2 26 31.5 33.2" />
          <path className="account-head" d="M20.1 7.2C24 7.1 26.7 9.9 26.6 13.7C26.5 17.6 23.8 20.4 19.9 20.3C16.1 20.2 13.5 17.4 13.6 13.5C13.7 9.8 16.4 7.3 20.1 7.2Z" />
        </svg>
      </button>
      <div id="account-menu" className="account-menu" hidden={!open}>
        {account && (
          <p className="account-who">
            {account.fullName && <strong>{account.fullName}</strong>}
            <span>{account.email}</span>
          </p>
        )}
        <ul>
          {places.map(({ area, href, label }) => (
            <li key={href}>
              <Link href={href} prefetch={false} aria-current={area && area === current ? "true" : undefined} onClick={() => setOpen(false)}>{label}</Link>
            </li>
          ))}
          <li><button type="button" disabled={busy} onClick={logOut}>{words}</button></li>
        </ul>
      </div>
    </div>
  );
}
