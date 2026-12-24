"use client";

import { usePathname } from "next/navigation";
import type { UserRole } from "@/lib/contracts";
import { PendingLink } from "./PendingLink";

const LINKS: Record<UserRole, { href: string; label: string; under?: string }[]> = {
  patient: [{ href: "/account", label: "My profile", under: "/account/bookings/" }],
  clinician: [
    { href: "/clinician", label: "My schedule", under: "/clinician/sessions/" },
    { href: "/clinician/times", label: "My times" },
  ],
  coordinator: [
    { href: "/coordinator", label: "Today" },
    { href: "/coordinator/bookings", label: "Bookings", under: "/coordinator/bookings/" },
    { href: "/coordinator/availability", label: "Times" },
    { href: "/coordinator/therapists", label: "Therapists", under: "/coordinator/therapists/" },
  ],
};

export function ShellNav({ role }: { role: UserRole }) {
  const pathname = usePathname();
  const staff = role !== "patient";
  return (
    <nav aria-label="Main" className={`order-2 -mx-2 md:mx-0 ${staff ? "w-full md:w-auto" : "max-md:-mt-1 max-md:mr-auto"}`}>
      <ul className="flex gap-1 max-[359px]:gap-0">
        {LINKS[role].map(({ href, label, under }) => {
          const current = pathname === href || (under !== undefined && pathname.startsWith(under));
          return (
            <li key={href}>
              <PendingLink
                href={href}
                aria-current={pathname === href ? "page" : undefined}
                className={`relative flex min-h-11 items-center px-2 font-bold hover:text-accent max-[359px]:px-1.5 md:min-h-16 md:px-3 ${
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
