"use client";

import { usePathname } from "next/navigation";
import type { UserRole } from "@/lib/contracts";
import { PendingLink } from "./PendingLink";

const LINKS: Record<UserRole, { href: string; label: string; under?: string }[]> = {
  patient: [{ href: "/account", label: "My sessions" }],
  clinician: [{ href: "/clinician", label: "My schedule" }],
  coordinator: [
    { href: "/coordinator", label: "Today" },
    { href: "/coordinator/bookings", label: "Bookings", under: "/coordinator/bookings/" },
    { href: "/coordinator/availability", label: "Availability" },
  ],
};

export function ShellNav({ role }: { role: UserRole }) {
  const pathname = usePathname();
  const wide = role === "coordinator";
  return (
    <nav aria-label="Main" className={wide ? "order-2 -mx-2 w-full md:mx-0 md:w-auto" : "order-2"}>
      <ul className="flex gap-1">
        {LINKS[role].map(({ href, label, under }) => {
          const current = pathname === href || (under !== undefined && pathname.startsWith(under));
          return (
            <li key={href}>
              <PendingLink
                href={href}
                aria-current={pathname === href ? "page" : undefined}
                className={`relative flex min-h-11 items-center px-2 font-bold hover:text-accent md:min-h-16 md:px-3 ${
                  current ? "text-accent underline decoration-2 underline-offset-8" : ""
                }`}
              >
                {label}
              </PendingLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
