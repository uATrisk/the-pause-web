"use client";

import { useLogout } from "@/components/account/useLogout";

export function LogoutButton() {
  const { busy, words, logOut } = useLogout();
  return (
    <button type="button" onClick={logOut} disabled={busy} className="min-h-11 cursor-pointer font-bold hover:text-accent disabled:opacity-60">
      {words}
    </button>
  );
}
