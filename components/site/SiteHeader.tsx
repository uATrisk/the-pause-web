"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { GuestIcon } from "@/components/account/GuestIcon";
import { BOOKING_OPEN } from "@/lib/flags";
import { askToInstall, useInstall } from "@/components/phone/useInstall";
import { useBackButton } from "@/components/phone/useBackButton";
import { useSettled } from "@/components/phone/useSettled";
import { Logo } from "./Logo";
import { SiteAccount } from "./SiteAccount";
import { useSiteModal } from "./SiteModalProvider";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/services", label: "Services" },
  { href: "/team", label: "Our team" },
  { href: "/fees", label: "Fees" },
] as const;

interface SiteHeaderProps {
  className?: string;
}

export function SiteHeader({ className }: SiteHeaderProps) {
  const pathname = usePathname();
  const { openContact, openInstall } = useSiteModal();
  const install = useInstall();
  const ahead = useSettled() ? null : false;
  const [menuOpen, setMenuOpen] = useState(false);
  useBackButton(menuOpen, () => setMenuOpen(false));
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const navRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    function handleDocumentClick(event: MouseEvent) {
      const target = event.target as Node | null;
      if (!target) return;
      if (
        menuButtonRef.current?.contains(target) ||
        navRef.current?.contains(target)
      ) {
        return;
      }
      setMenuOpen(false);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen((prev) => {
          if (prev) {
            menuButtonRef.current?.focus();
          }
          return false;
        });
      }
    }

    document.addEventListener("click", handleDocumentClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("click", handleDocumentClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return (
    <header className={className}>
      <Link className="logo" href="/" prefetch={ahead}>
        <Logo />
      </Link>
      <nav
        ref={navRef}
        id="navigation"
        aria-label="Main navigation"
        className={menuOpen ? "open" : undefined}
      >
        {NAV_LINKS.map((link) => {
          const isCurrent = pathname === link.href;
          return (
            <Link
              key={link.href}
              href={link.href}
              prefetch={ahead}
              aria-current={isCurrent ? "page" : undefined}
              onClick={() => setMenuOpen(false)}
            >
              {link.label}
            </Link>
          );
        })}
        {BOOKING_OPEN && <a className="login-link" href="/login">Log in</a>}
        {/* On phones, in place of the button beside the menu. The focus goes back to the menu button afterwards. */}
        <button
          type="button"
          className="nav-contact"
          onClick={() => {
            setMenuOpen(false);
            menuButtonRef.current?.focus();
            openContact();
          }}
        >
          Get in touch
        </button>
        {install && (
          <button
            type="button"
            className="nav-contact"
            onClick={() => {
              setMenuOpen(false);
              menuButtonRef.current?.focus();
              if (install === "ask") void askToInstall();
              else openInstall();
            }}
          >
            Add to home screen
          </button>
        )}
      </nav>
      <button
        type="button"
        className="contact"
        data-contact=""
        onClick={openContact}
      >
        <svg aria-hidden="true">
          <use href="#chat" />
        </svg>
        Get in touch
      </button>
      {BOOKING_OPEN && <SiteAccount />}
      {BOOKING_OPEN && <GuestIcon />}
      <button
        ref={menuButtonRef}
        type="button"
        id="menu"
        aria-label={menuOpen ? "Close menu" : "Open menu"}
        aria-expanded={menuOpen}
        aria-controls="navigation"
        onClick={() => setMenuOpen((prev) => !prev)}
      >
        <span />
        <span />
      </button>
    </header>
  );
}
