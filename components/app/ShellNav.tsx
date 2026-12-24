"use client";

import { usePathname } from "next/navigation";
import type { UserRole } from "@/lib/contracts";
import { BarIcon, type BarIconName } from "@/components/phone/BarIcon";
import { PendingLink } from "./PendingLink";

/** The staff pages. A patient has one page, which the profile icon opens. */
const LINKS: Record<Exclude<UserRole, "patient">, { href: string; label: string; icon: BarIconName; under?: string }[]> = {
  clinician: [
    { href: "/clinician", label: "My schedule", icon: "bookings", under: "/clinician/sessions/" },
    { href: "/clinician/times", label: "My times", icon: "times" },
  ],
  coordinator: [
    { href: "/coordinator", label: "Today", icon: "today" },
    { href: "/coordinator/bookings", label: "Bookings", icon: "bookings", under: "/coordinator/bookings/" },
    { href: "/coordinator/availability", label: "Times", icon: "times" },
    { href: "/coordinator/therapists", label: "Therapists", icon: "team", under: "/coordinator/therapists/" },
  ],
};

export function ShellNav({ role }: { role: keyof typeof LINKS }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="phone-bar order-2 min-[761px]:!block min-[761px]:max-md:w-full">
      <ul className="flex gap-1">
        {LINKS[role].map(({ href, label, icon, under }) => {
          const current = pathname === href || (under !== undefined && pathname.startsWith(under));
          return (
            <li key={href}>
              <PendingLink
                href={href}
                aria-current={pathname === href ? "page" : undefined}
                data-open={current ? "" : undefined}
                className={`relative min-[761px]:flex min-[761px]:min-h-16 items-center px-3 font-bold hover:text-accent ${
                  current ? "min-[761px]:text-accent min-[761px]:underline decoration-2 underline-offset-8" : ""
                }`}
              >
                <BarIcon name={icon} />
                <span>{label}</span>
              </PendingLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
