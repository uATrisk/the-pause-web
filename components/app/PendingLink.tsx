"use client";

import Link, { useLinkStatus } from "next/link";
import { useEffect, type ComponentProps } from "react";
import { startWait, stopWait } from "@/components/phone/wait";

function Hint({ href }: { href: string }) {
  const { pending } = useLinkStatus();
  useEffect(() => {
    // Another day or filter of the same page keeps that page in view.
    if (!pending || new URL(href, location.href).pathname === location.pathname) return;
    startWait();
    return stopWait;
  }, [pending, href]);
  return pending ? <span role="status" className="app-wait" aria-label="Loading" /> : null;
}

/** A link to a private page: never loaded ahead, and it shows when it is working. */
export function PendingLink({ children, href, ...props }: Omit<ComponentProps<typeof Link>, "prefetch" | "href"> & { href: string }) {
  return (
    <Link {...props} href={href} prefetch={false}>
      {children}
      <Hint href={href} />
    </Link>
  );
}
