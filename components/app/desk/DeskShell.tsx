import Link from "next/link";
import type { ReactNode } from "react";
import { AccountMenu } from "@/components/account/AccountMenu";
import { Logo } from "@/components/site/Logo";
import type { UserRole } from "@/lib/contracts";
import { demoPayments } from "@/server/core/env";
import { getClinic } from "@/server/queries";
import { viewer } from "@/server/viewer";
import { ClinicProvider } from "../ClinicProvider";
import { RememberLogin } from "../RememberLogin";
import { DeskNav } from "./DeskNav";
import "./desk.css";

/** The frame around the admin's and the therapists' pages: a menu on the left, and on a phone a bar at the bottom.
    Plain and light on purpose. The paper and the emergency numbers belong to the pages that patients see. */
export async function DeskShell({ role, children }: { role: Exclude<UserRole, "patient">; children: ReactNode }) {
  const [current, clinic] = await Promise.all([viewer(), getClinic()]);
  return (
    <div className="desk">
      <RememberLogin loggedIn={current !== null} />
      <a href="#main" className="sr-only z-50 rounded-lg bg-white p-3 font-bold focus:not-sr-only focus:absolute focus:top-2 focus:left-2">
        Skip to main content
      </a>
      {demoPayments() && (
        <p className="bg-[#dfe9f7] px-5 py-1.5 text-center text-sm font-bold print:hidden">
          Test site: no real payments or sessions. Please don&rsquo;t enter health details.
        </p>
      )}
      <header className="desk-side">
        <Link href="/" prefetch={false} className="desk-logo">
          <Logo className="min-[761px]:hidden" />
          <Logo tone="on-navy" className="max-[760px]:hidden" />
          <span>{role === "coordinator" ? "Admin" : "Therapist"}</span>
        </Link>
        <DeskNav role={role} />
        {current && (
          <AccountMenu named account={{ fullName: current.fullName, email: current.email, areas: current.areas }} current={role} />
        )}
      </header>
      <main id="main" tabIndex={-1}><ClinicProvider clinic={clinic}>{children}</ClinicProvider></main>
    </div>
  );
}
