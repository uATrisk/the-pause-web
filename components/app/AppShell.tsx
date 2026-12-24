import Link from "next/link";
import type { ReactNode } from "react";
import { PhoneBar } from "@/components/phone/PhoneBar";
import { AccountMenu } from "@/components/account/AccountMenu";
import { GuestIcon } from "@/components/account/GuestIcon";
import { Logo } from "@/components/site/Logo";
import { PIN } from "@/components/site/SiteSymbols";
import {
  CLINIC_MAPS_HREF, CLINIC_PHONE_DISPLAY, CLINIC_PHONE_HREF, CLINIC_STREET_ADDRESS,
} from "@/content/site";
import type { UserRole } from "@/lib/contracts";
import { BOOKING_OPEN } from "@/lib/flags";
import { demoPayments } from "@/server/core/env";
import { viewer } from "@/server/viewer";
import { RememberLogin } from "./RememberLogin";
import { ShellNav } from "./ShellNav";

/** Header and footer for every booking, account and staff screen. */
export async function AppShell({ role, bar = true, children }: {
  role: UserRole | null;
  /** The bar with the main places, on phones. Off where one thing has to be finished, such as a booking. */
  bar?: boolean;
  children: ReactNode;
}) {
  const staff = role === "coordinator" || role === "clinician";
  // Before booking opens, the site may have no database to ask.
  const current = role || BOOKING_OPEN ? await viewer() : null;
  return (
    <div className="flex min-h-dvh flex-col">
      <RememberLogin loggedIn={current !== null} />
      <a href="#main" className="sr-only z-10 rounded-lg bg-white p-3 font-bold focus:not-sr-only focus:absolute focus:top-2 focus:left-2">
        Skip to main content
      </a>
      {demoPayments() && (
        <p className="bg-accent print:hidden px-5 py-2 text-center text-sm font-bold text-accent-foreground">
          Test site: no real payments or sessions. Please don&rsquo;t enter health details.
        </p>
      )}
      <header className="relative z-30 flex print:hidden w-full flex-wrap items-center gap-x-4 px-5 md:gap-x-6 pt-[env(safe-area-inset-top)] md:min-h-22 md:px-[5.25vw]">
        <Link href="/" prefetch={false} className="mr-auto flex min-h-13 items-center md:min-h-16">
          <Logo className="-ml-[3px] h-7 w-auto md:h-[clamp(1.89rem,2.34vw,2.96rem)]" />
        </Link>
        {/* On phones the number is in the footer, so the top stays calm. */}
        {!staff && (
          <a href={CLINIC_PHONE_HREF} className="hidden min-h-11 flex-col justify-center text-right text-sm leading-snug hover:text-accent md:flex">
            <span>Need help? Call us</span> <strong>{CLINIC_PHONE_DISPLAY}</strong>
          </a>
        )}
        {staff && <ShellNav role={role} />}
        {!current && bar && BOOKING_OPEN && <GuestIcon />}
        {current && (
          <div className={staff ? "order-3" : ""}>
            <AccountMenu account={{ fullName: current.fullName, email: current.email, areas: current.areas }} current={role} />
          </div>
        )}
      </header>
      <main id="main" tabIndex={-1} className="flex-1">
        {children}
      </main>
      <Footer staff={staff} fees={bar} />
      {!staff && bar && BOOKING_OPEN && <PhoneBar place="app" member={current !== null} />}
    </div>
  );
}

const quietLink = "inline-flex min-h-11 items-center font-bold text-foreground underline decoration-1 underline-offset-4";
const footerLink = "inline-flex min-h-11 items-center underline decoration-[#fffaf066] decoration-1 underline-offset-4 hover:decoration-[#fffaf0]";

/** The public footer. Staff get the short version, so their lists stay near the end of the page.
    On a phone it is a few quiet lines on the same paper, because an app has no website footer under every screen. */
function Footer({ staff, fees }: { staff: boolean; /** On phones the bar has no place for Fees. */ fees: boolean }) {
  return (
    <footer className="app-navy print:hidden text-[#fffaf0] max-sm:bg-transparent max-sm:bg-none max-sm:text-muted-foreground">
      <div className={`mx-auto max-w-[88.125rem] px-5 max-sm:pt-0 max-sm:pb-6 md:w-[85%] md:px-0 ${staff ? "py-8" : "py-12 md:py-16"}`}>
        {!staff && (
          <p className="flex flex-wrap gap-x-6 border-t pt-3 sm:hidden">
            <a className={quietLink} href={CLINIC_PHONE_HREF}>{CLINIC_PHONE_DISPLAY}</a>
            <a className={quietLink} href={CLINIC_MAPS_HREF} target="_blank" rel="noopener noreferrer">Find the clinic</a>
            {fees && <a className={quietLink} href="/fees">Fees</a>}
          </p>
        )}
        {!staff && (
          <div className="mb-7 hidden sm:grid gap-x-12 gap-y-5 border-b border-[#fffaf033] pb-6 md:grid-cols-[1fr_auto]">
            <div>
              <Link href="/" prefetch={false} className="inline-flex min-h-11 items-center">
                <Logo tone="on-navy" className="-ml-[3px] h-7 w-auto md:h-[clamp(1.89rem,2.34vw,2.96rem)]" />
              </Link>
              <p className="mt-1 opacity-80">Center for Mental Health &amp; Psychological Care</p>
              <div className="mt-3 flex max-w-[26em] items-start gap-2 text-[0.95rem]">
                <svg viewBox="0 0 100 100" aria-hidden="true" className="mt-0.5 size-5 shrink-0 fill-[#a2cdec]"><path d={PIN} /></svg>
                <div>
                  <p className="leading-normal opacity-90">{CLINIC_STREET_ADDRESS}</p>
                  <a className={`${footerLink} font-bold`} href={CLINIC_MAPS_HREF} target="_blank" rel="noopener noreferrer">Open in Google Maps</a>
                </div>
              </div>
            </div>
            <a className={`${footerLink} justify-self-start font-bold`} href={CLINIC_PHONE_HREF}>{CLINIC_PHONE_DISPLAY}</a>
            {fees && <a className={`${footerLink} justify-self-start min-[761px]:hidden`} href="/fees">Fees</a>}
          </div>
        )}
        <p className={`max-w-[52em] text-[0.95rem] leading-relaxed max-sm:text-sm ${staff ? "max-sm:border-t max-sm:pt-4" : "max-sm:pt-1"}`}>
          The Pause is not an emergency service. If you or someone else is in danger, call{" "}
          <a className="font-bold underline underline-offset-4" href="tel:112">112</a>. For free mental health support at any hour, call
          Tele MANAS on <a className="font-bold underline underline-offset-4" href="tel:14416">14416</a>.
        </p>
      </div>
    </footer>
  );
}
