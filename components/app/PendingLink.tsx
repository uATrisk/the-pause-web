"use client";

import Link, { useLinkStatus } from "next/link";
import type { ComponentProps } from "react";

function Hint() {
  const { pending } = useLinkStatus();
  return pending ? <span role="status" className="app-wait" aria-label="Loading" /> : null;
}

/** A link to a private page: never loaded ahead, and it shows when it is working. */
export function PendingLink({ children, ...props }: Omit<ComponentProps<typeof Link>, "prefetch">) {
  return (
    <Link {...props} prefetch={false}>
      {children}
      <Hint />
    </Link>
  );
}
