"use client";

import { useEffect } from "react";
import type { UserRole } from "@/lib/contracts";
import { rememberLogin } from "@/lib/login-hint";

/** Lets the public pages, which are the same for everyone, name the right link in their menu. */
export function RememberLogin({ role }: { role: UserRole | null }) {
  useEffect(() => rememberLogin(role), [role]);
  return null;
}
