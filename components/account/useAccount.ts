"use client";

import { useEffect, useState } from "react";
import type { AccountDto } from "@/lib/contracts";
import { isLoginChange, rememberLogin } from "@/lib/login-hint";

const FRESH_MS = 60_000;
/** The last answer, kept while someone moves between the public pages. */
let known: AccountDto | null = null;
let askedAt = -Infinity;

/** The logged-in person on a public page. The server decides; the note in the browser only bridges the wait. */
export function useAccount(): AccountDto | null {
  const [account, setAccount] = useState(known);

  useEffect(() => {
    let shown = true;
    async function ask() {
      askedAt = performance.now();
      try {
        const response = await fetch("/api/me", { cache: "no-store" });
        if (!response.ok) return;
        ({ account: known } = (await response.json()) as { account: AccountDto | null });
        rememberLogin(known !== null);
        if (shown) setAccount(known);
      } catch {
        // Offline. The header stays as it is, and /login still checks for real.
      }
    }
    // Safari and Chrome bring a page back as it was, from before the login or logout.
    const back = (event: PageTransitionEvent) => { if (event.persisted) void ask(); };
    const elsewhere = (event: StorageEvent) => { if (isLoginChange(event)) void ask(); };
    if (performance.now() - askedAt > FRESH_MS) void ask();
    window.addEventListener("pageshow", back);
    window.addEventListener("storage", elsewhere);
    return () => {
      shown = false;
      window.removeEventListener("pageshow", back);
      window.removeEventListener("storage", elsewhere);
    };
  }, []);

  return account;
}
