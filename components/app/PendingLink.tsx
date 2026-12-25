"use client";

import Link, { useLinkStatus } from "next/link";
import { useEffect, type ComponentProps } from "react";
import { startWait, stopWait } from "@/components/phone/wait";

/** Inside a link: tells the style sheets and the waiting screen that its page was asked for. */
export function Asked({ href }: { href: string }) {
  const { pending } = useLinkStatus();
  useEffect(() => {
    // Another day or filter of the same page keeps that page in view.
    if (!pending || new URL(href, location.href).pathname === location.pathname) return;
    startWait();
    return stopWait;
  }, [pending, href]);
  // Nothing to see here: the style sheets make the whole row or button answer while this is in it.
  return pending ? <span role="status" className="app-asked" aria-label="Loading" /> : null;
}

/** A link to a private page: never loaded ahead, and the tapped row answers at once. */
export function PendingLink({ children, href, ...props }: Omit<ComponentProps<typeof Link>, "prefetch" | "href"> & { href: string }) {
  return (
    <Link {...props} href={href} prefetch={false}>
      {children}
      <Asked href={href} />
    </Link>
  );
}
