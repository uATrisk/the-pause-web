"use client";

import { AccountMenu } from "@/components/account/AccountMenu";
import { useAccount } from "@/components/account/useAccount";

/** The profile icon on the public pages. The style sheet shows either this or "Log in", never both. */
export function SiteAccount() {
  return <div className="site-account"><AccountMenu account={useAccount()} /></div>;
}
