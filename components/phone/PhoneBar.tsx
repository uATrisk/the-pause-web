"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Asked, PendingLink } from "@/components/app/PendingLink";
import { BarIcon, type BarIconName } from "./BarIcon";
import { usePicturesAhead } from "./usePicturesAhead";
import { useSettled } from "./useSettled";
import { useSureTaps } from "./useSureTaps";
import "./phone.css";

/** The public pages and the app are two documents. A link inside one is instant, a link to the other loads. */
type Place = "site" | "app";
const TABS: { href: string; label: string; icon: BarIconName; place: Place; under?: string; only?: "member" | "guest" }[] = [
  { href: "/", label: "Home", icon: "home", place: "site" },
  { href: "/services", label: "Services", icon: "services", place: "site", under: "/fees" },
  { href: "/book", label: "Book", icon: "book", place: "app" },
  { href: "/team", label: "Our team", icon: "team", place: "site" },
  { href: "/account", label: "Profile", icon: "profile", place: "app", only: "member" },
  { href: "/login", label: "Log in", icon: "login", place: "app", only: "guest" },
];

/** The main places, under the thumb. Only on phones, and only once booking is open. */
export function PhoneBar({ place, member }: {
  place: Place;
  /** Whether someone is logged in. The public pages leave it out: their style sheet asks the note in the browser. */
  member?: boolean;
}) {
  const pathname = usePathname();
  const bar = useRef<HTMLElement>(null);
  useSureTaps(bar);
  const settled = useSettled();
  usePicturesAhead(settled);
  const [leaving, setLeaving] = useState<string | null>(null);

  useEffect(() => {
    const back = () => setLeaving(null);
    window.addEventListener("pageshow", back);
    return () => window.removeEventListener("pageshow", back);
  }, []);

  function leave(event: MouseEvent, href: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    if (leaving) {
      event.preventDefault();
      return;
    }
    setLeaving(href);
  }

  return (
    <nav
      ref={bar}
      className="phone-bar phone-bar-visitor"
      aria-label="Quick links"
      data-leaving={leaving ? "" : undefined}
      onClickCapture={(event) => {
        if (leaving) {
          event.preventDefault();
          event.stopPropagation();
        }
      }}
    >
      <ul>
        {TABS.filter((tab) => member === undefined || !tab.only || (tab.only === "member") === member).map((tab) => {
          const { href, label, icon, only, under } = tab;
          const inside = pathname === under || (href !== "/" && pathname.startsWith(`${href}/`));
          const shared = {
            href,
            "aria-current": pathname === href ? ("page" as const) : undefined,
            "data-open": pathname === href || inside ? "" : undefined,
          };
          const content = <><BarIcon name={icon} /><span>{label}</span></>;
          return (
            <li key={href} data-only={member === undefined ? only : undefined}>
              {tab.place !== place ? (
                <a {...shared} data-tapped={leaving === href ? "" : undefined} onClick={(event) => leave(event, href)}>{content}</a>
              ) : place === "site" ? (
                <Link {...shared} prefetch={settled ? null : false}>{content}<Asked href={href} /></Link>
              ) : (
                <PendingLink {...shared}>{content}</PendingLink>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
