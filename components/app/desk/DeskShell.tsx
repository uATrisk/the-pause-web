import Link from "next/link";
import type { ReactNode } from "react";
import { AccountMenu } from "@/components/account/AccountMenu";
import { Logo } from "@/components/site/Logo";
import type { UserRole } from "@/lib/contracts";
import { demoPayments } from "@/server/core/env";
import { getClinic, getMyName } from "@/server/queries";
import { viewer } from "@/server/viewer";
import { ClinicProvider } from "../ClinicProvider";
import { RememberLogin } from "../RememberLogin";
import { DeskNav } from "./DeskNav";
import "./desk.css";

/** The frame around the admin's and the therapists' pages: the places in one line at the top, and on a phone in a bar at the
    bottom. White on purpose. The paper and the emergency numbers belong to the pages that patients see. */
export async function DeskShell({ role, children }: { role: Exclude<UserRole, "patient">; children: ReactNode }) {
  const [current, clinic, name] = await Promise.all([viewer(), getClinic(), role === "clinician" ? getMyName() : null]);
  return (
    <div className="desk">
      <RememberLogin loggedIn={current !== null} />
      <a href="#main" className="sr-only z-50 rounded-lg bg-white p-3 font-bold focus:not-sr-only focus:absolute focus:top-2 focus:left-2">
        Skip to main content
      </a>
      {demoPayments() && (
        <p className="bg-[#dfe9f7] px-5 py-1 text-center text-sm font-bold print:hidden">
          Test site: no real payments or sessions. Please don&rsquo;t enter health details.
        </p>
      )}
      <header className="desk-top">
        <Link href="/" prefetch={false} className="desk-logo"><Logo /></Link>
        <DeskNav role={role} />
        <span className="desk-who max-[760px]:hidden">{name ?? (role === "coordinator" ? "Admin" : "Therapist")}</span>
        <span className="desk-who min-[761px]:hidden!">{role === "coordinator" ? "Admin" : "Therapist"}</span>
        {current && (
          <AccountMenu account={{ fullName: current.fullName, email: current.email, areas: current.areas }} current={role} />
        )}
      </header>
      <main id="main" tabIndex={-1}><ClinicProvider clinic={clinic}>{children}</ClinicProvider></main>
    </div>
  );
}
