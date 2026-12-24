import type { ReactNode } from "react";
import type { PatientBookingDto } from "@/lib/contracts";
import { formatDate, formatTime } from "@/lib/format";
import { PendingLink } from "../PendingLink";
import { StatusTag } from "../StatusTag";
import { primaryButton, tapLink } from "../styles";
import { PLACE } from "../words";

/** The one thing to do next for a coming session, if there is one. */
function NextThing({ booking: b }: { booking: PatientBookingDto }) {
  const page = `/account/bookings/${b.id}`;
  if (b.canJoin) {
    return <PendingLink href={page} className={`${primaryButton} relative mt-3 max-sm:w-full`}>Join session</PendingLink>;
  }
  const note = (before: string, href: string, link: ReactNode) => (
    <p className="app-yellow mt-3 flex flex-wrap items-center gap-x-1.5 rounded-xl px-3.5 py-1">
      {before} <PendingLink href={href} className={tapLink}>{link}</PendingLink>
    </p>
  );
  if (b.status === "held" && b.holdExpiresAt) return note(`We keep this time until ${formatTime(b.holdExpiresAt)}.`, page, "Finish paying");
  if (b.status === "confirmed" && !b.intakeSubmitted) return note("Before your session:", `${page}/intake`, "answer a few private questions");
  return null;
}

export function SessionRows({ bookings, remind = false }: { bookings: PatientBookingDto[]; remind?: boolean }) {
  return (
    <ul className="divide-y">
      {bookings.map((b) => (
        <li key={b.id} className="py-4">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <PendingLink href={`/account/bookings/${b.id}`} className={`${tapLink} text-lg`}>
              {formatDate(b.startsAt)}, {formatTime(b.startsAt)}
            </PendingLink>
            <StatusTag status={b.status} />
          </div>
          <p className="text-muted-foreground">{b.therapist.name}, {PLACE[b.format].toLowerCase()}</p>
          {remind && <NextThing booking={b} />}
        </li>
      ))}
    </ul>
  );
}
