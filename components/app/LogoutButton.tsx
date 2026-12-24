"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { rememberLogin } from "@/lib/login-hint";

export function LogoutButton() {
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");

  async function logOut() {
    if (state === "busy") return;
    setState("busy");
    const { error } = await authClient.signOut().catch(() => ({ error: true }));
    if (error) return setState("failed");
    rememberLogin(null);
    // A full page load, so nothing private stays in this tab's memory.
    window.location.assign("/login");
  }

  return (
    <button
      type="button"
      onClick={logOut}
      disabled={state === "busy"}
      className="min-h-11 cursor-pointer font-bold hover:text-accent disabled:opacity-60"
    >
      {state === "failed" ? "Try logging out again" : state === "busy" ? "Logging out…" : "Log out"}
    </button>
  );
}
