"use client";

import { useState } from "react";
import { keepBooking } from "@/lib/booking/kept";
import { rememberLogin } from "@/lib/login-hint";

export function useLogout() {
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");

  async function logOut() {
    if (state === "busy") return;
    setState("busy");
    try {
      // Loaded only now, so the public pages stay light.
      const { authClient } = await import("@/lib/auth-client");
      const { error } = await authClient.signOut();
      if (error) return setState("failed");
    } catch {
      return setState("failed");
    }
    rememberLogin(false);
    keepBooking(null);
    // A full page load, so nothing private stays in this tab's memory.
    window.location.assign("/login");
  }

  const words = { idle: "Log out", busy: "Logging out…", failed: "Try logging out again" }[state];
  return { busy: state === "busy", words, logOut };
}
