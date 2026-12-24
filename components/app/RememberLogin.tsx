"use client";

import { useEffect } from "react";
import { rememberLogin } from "@/lib/login-hint";

/** Keeps the note for the public pages in step with the real login. */
export function RememberLogin({ loggedIn }: { loggedIn: boolean }) {
  useEffect(() => rememberLogin(loggedIn), [loggedIn]);
  return null;
}
