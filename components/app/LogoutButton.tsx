"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function LogoutButton() {
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");

  async function logOut() {
    if (state === "busy") return;
    setState("busy");
    const { error } = await authClient.signOut().catch(() => ({ error: true }));
    if (error) return setState("failed");
    // A full page load, so nothing private stays in this tab's memory.
    window.location.assign("/login");
  }

  return (
    <button
      type="button"
      onClick={logOut}
      disabled={state === "busy"}
      className="min-h-11 cursor-pointer font-bold underline-offset-4 hover:underline disabled:opacity-60"
    >
      {state === "failed" ? "Try logging out again" : state === "busy" ? "Logging out…" : "Log out"}
    </button>
  );
}
