"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { AccountDto, UserRole } from "@/lib/contracts";
import { ProfileFace } from "./ProfileFace";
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
export function AccountMenu({ account, current = null, named = false }: {
  account: AccountDto | null;
  /** Say who is logged in beside the icon, where there is room. */
  named?: boolean;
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
  const name = named && account ? account.fullName ?? account.email : null;
  return (
    <div ref={root} className="account">
      <button
        ref={button} type="button" className="account-button" aria-label={name ? `My account, ${name}` : "My account"} aria-expanded={open} aria-controls="account-menu"
        onClick={() => setOpen(!open)}
      >
        <ProfileFace />
        {name && <span className="account-name">{name}</span>}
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
