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
          <path className="account-body" d="M4 42C4.2 33.8 7.3 29.6 13.9 28.2L23.4 28.5C29.6 29.7 33.1 33.7 33.6 42Z" />
          <path className="account-face" d="M13.9 20.9C14.3 23.6 14.2 26 13.8 28.2C16.5 31.2 20.8 31.3 23.5 28.5C23.2 27.4 23.1 26.2 23.2 25C25 25.2 26.7 25 27.5 24.2C28.3 23.3 27.9 21.9 28.3 20.9C29.1 20.5 29.7 20.2 29.6 19.6C29.4 18.7 28.1 17.4 27.9 15.9C27.5 12.3 26.1 9 20.9 8.6C15.2 8.3 12.1 12.9 13.9 20.9Z" />
          <path className="account-hair" d="M14 23.3C12 24 10.2 22.7 10.2 20.9C8.2 20.2 7.4 18.3 8.5 16.6C6.9 15.3 6.9 13.1 8.6 12C8 9.9 9.4 8.2 11.5 8.4C11.8 6.2 13.9 5.2 15.6 6.3C16.7 4.5 19.3 4.2 20.5 5.8C22.3 4.8 24.4 5.8 24.7 7.6C26.8 7.6 28 9.5 27.2 11.3C25.8 12.6 24.1 12.6 22.9 11.7C22.3 13.5 20.7 14.1 19.3 13.8C19.5 15.4 18.6 16.7 17.3 17.1C15.9 16.3 14.6 17.3 14.8 18.8C14.9 20.1 14.6 21.9 14 23.3Z" />
          <path className="account-line" d="M24.6 17.2L24.6 17.900M23.9 21.7C24.8 22.1 25.7 22 26.5 21.5" />
          <path className="account-curl" d="M11.3 13.6C12.3 11.7 14.6 11.9 15 13.500M16.5 9.7C17.9 8.4 19.9 8.9 20.3 10.400M11.6 18.5C12.3 17.7 13.2 17.7 13.7 18.2" />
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
