import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/site/Logo";
import { CLINIC_PHONE_DISPLAY, CLINIC_PHONE_HREF } from "@/content/site";
import type { UserRole } from "@/lib/contracts";
import { demoPayments } from "@/server/core/env";
import { LogoutButton } from "./LogoutButton";
import { ShellNav } from "./ShellNav";

/** Header and footer for every booking, account and staff screen. */
export function AppShell({ role, children }: { role: UserRole | null; children: ReactNode }) {
  const staff = role === "coordinator" || role === "clinician";
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only z-10 rounded-lg bg-white p-3 font-bold focus:not-sr-only focus:absolute focus:top-2 focus:left-2">
        Skip to main content
      </a>
      {demoPayments() && (
        <p className="bg-accent px-5 py-2 text-center text-sm font-bold text-accent-foreground">
          Test site: no real money and no real appointments. Please don&rsquo;t enter real health details.
        </p>
      )}
      <header className="border-b bg-white">
        <div className={`mx-auto flex w-full flex-wrap items-center gap-x-6 px-5 ${staff ? "max-w-6xl" : "max-w-3xl"}`}>
          <Link href="/" prefetch={false} className="mr-auto flex min-h-16 items-center">
            <Logo className="-ml-[3px] h-6 w-auto min-[360px]:h-7" />
          </Link>
          {!staff && (
            <a href={CLINIC_PHONE_HREF} className="flex min-h-11 flex-col justify-center text-right text-sm leading-snug hover:underline">
              <span>Need help? Call us</span> <strong>{CLINIC_PHONE_DISPLAY}</strong>
            </a>
          )}
          {role && <ShellNav role={role} />}
          {role && (
            <div className={staff ? "order-1 md:order-3" : "order-3"}>
              <LogoutButton />
            </div>
          )}
        </div>
      </header>
      <main id="main" tabIndex={-1} className="flex-1">
        {children}
      </main>
      <footer className="bg-primary text-primary-foreground">
        <p className={`mx-auto px-5 py-8 text-sm leading-relaxed ${staff ? "max-w-6xl" : "max-w-3xl"}`}>
          The Pause is not an emergency service. If you or someone else is in danger, call{" "}
          <a className="font-bold underline" href="tel:112">112</a>. For free mental health support at any hour, call
          Tele MANAS on <a className="font-bold underline" href="tel:14416">14416</a>.
        </p>
      </footer>
    </div>
  );
}
