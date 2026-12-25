"use client";

import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { BarIcon, type BarIconName } from "@/components/phone/BarIcon";
import { useSureTaps } from "@/components/phone/useSureTaps";
import type { UserRole } from "@/lib/contracts";
import { Dialog } from "../Dialog";
import { PendingLink } from "../PendingLink";

interface Place {
  href: string;
  label: string;
  icon: BarIconName;
  under?: string;
  /** On a phone it stands behind "More". */
  more?: boolean;
  /** Only behind "More". On a laptop another page leads to it. */
  behind?: boolean;
  /** A page that only another place leads to: that place is lit on a laptop. */
  also?: string;
}

const PLACES: Record<Exclude<UserRole, "patient">, Place[]> = {
  clinician: [
    { href: "/clinician", label: "My schedule", icon: "bookings", under: "/clinician/sessions/" },
    { href: "/clinician/times", label: "My times", icon: "times" },
    { href: "/clinician/profile", label: "My profile", icon: "profile" },
  ],
  coordinator: [
    { href: "/coordinator", label: "Today", icon: "today" },
    { href: "/coordinator/bookings", label: "Bookings", icon: "bookings", under: "/coordinator/bookings/" },
    { href: "/coordinator/availability", label: "Times", icon: "times" },
    { href: "/coordinator/patients", label: "Patients", icon: "profile", under: "/coordinator/patients/" },
    { href: "/coordinator/therapists", label: "Therapists", icon: "team", under: "/coordinator/therapists/", more: true },
    { href: "/coordinator/money", label: "Money", icon: "money", more: true },
    { href: "/coordinator/settings", label: "Settings", icon: "settings", more: true, also: "/coordinator/changes" },
    { href: "/coordinator/changes", label: "Record of changes", icon: "record", more: true, behind: true },
  ],
};

export function DeskNav({ role }: { role: keyof typeof PLACES }) {
  const pathname = usePathname();
  const bar = useRef<HTMLElement>(null);
  useSureTaps(bar);
  const [open, setOpen] = useState(false);
  const places = PLACES[role];
  const isOpen = ({ href, under }: Place) => pathname === href || (under !== undefined && pathname.startsWith(under));
  const behind = places.filter((p) => p.more);

  const link = (place: Place, onClick?: () => void) => (
    <PendingLink
      href={place.href} onClick={onClick}
      aria-current={pathname === place.href ? "page" : undefined} data-open={isOpen(place) || (!onClick && place.also === pathname) ? "" : undefined}
    >
      <BarIcon name={place.icon} />
      <span>{place.label}</span>
    </PendingLink>
  );

  return (
    <>
    <nav ref={bar} aria-label="Main" className="phone-bar">
      <ul>
        {places.map((place) => (
          <li key={place.href} data-more={place.more ? "" : undefined} data-behind={place.behind ? "" : undefined}>{link(place)}</li>
        ))}
        {behind.length > 0 && (
          <li className="desk-more">
            <button type="button" aria-haspopup="dialog" data-open={behind.some(isOpen) ? "" : undefined} onClick={() => setOpen(true)}>
              <BarIcon name="more" />
              <span>More</span>
            </button>
          </li>
        )}
      </ul>
    </nav>
    {behind.length > 0 && (
      <Dialog open={open} onClose={() => setOpen(false)} title="More">
        <ul className="desk-behind">{behind.map((place) => <li key={place.href}>{link(place, () => setOpen(false))}</li>)}</ul>
      </Dialog>
    )}
    </>
  );
}
