"use client";

import { useState, type ReactNode } from "react";
import { CLINIC_MAPS_HREF } from "@/content/site";
import type { PatientBookingDto } from "@/lib/contracts";
import { addDays, indiaDate, shortDay } from "@/lib/dates";
import { formatPlace, formatTime } from "@/lib/format";
import { PendingLink } from "../PendingLink";
import { Portrait } from "../Portrait";
import { StatusText } from "../StatusText";
import { primaryButton, quietButton, tapLink } from "../styles";

const FIRST_PAST = 5;

/** The session that is on, or about to begin. It stands above everything else. */
export function SessionNow({ booking: b, started }: { booking: PatientBookingDto; started: boolean }) {
  const page = `/account/bookings/${b.id}`;
  return (
    <section aria-label={started ? "Your session now" : "Your session starts soon"} className="app-navy rounded-3xl p-5 text-[#fffaf0] sm:p-7">
      <p className="font-bold">
        {started ? "Your session is now" : `Your session starts at ${formatTime(b.startsAt)}`}
      </p>
      <div className="mt-4 flex items-center gap-4">
        {b.therapist.photoUrl && <Portrait photoUrl={b.therapist.photoUrl} className="w-14" />}
        <div className="min-w-0">
          <p className="font-heading text-2xl leading-tight tracking-[-0.04em] break-words">{b.therapist.name}</p>
          <p className="mt-1 opacity-90">{formatTime(b.startsAt)} to {formatTime(b.endsAt)}, {formatPlace(b).toLowerCase()}</p>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2">
        {b.format === "online" ? (
          <PendingLink href={page} className="relative inline-flex min-h-12 items-center justify-center rounded-full bg-[#fffaf0] px-6 font-bold text-primary transition-colors duration-200 hover:bg-white max-sm:w-full">
            Join session
          </PendingLink>
        ) : (
          <>
            <a href={CLINIC_MAPS_HREF} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center justify-center rounded-full bg-[#fffaf0] px-6 font-bold text-primary transition-colors duration-200 hover:bg-white max-sm:w-full">
              Open in Google Maps
            </a>
            <PendingLink href={page} className="relative inline-flex min-h-11 items-center font-bold underline decoration-1 underline-offset-4">Details</PendingLink>
          </>
        )}
      </div>
    </section>
  );
}

/** The one thing to do next for a coming session, if there is one. */
function NextThing({ booking: b }: { booking: PatientBookingDto }) {
  const page = `/account/bookings/${b.id}`;
  if (b.status === "held" && b.holdExpiresAt) {
    return <PendingLink href={page} className={`${primaryButton} relative mt-4 w-full`}>Finish paying by {formatTime(b.holdExpiresAt)}</PendingLink>;
  }
  if (b.status === "confirmed" && !b.intakeSubmitted) {
    return <PendingLink href={`${page}/intake`} className={`${tapLink} -mb-2 mt-1`}>Answer a few questions first</PendingLink>;
  }
  return null;
}

function Row({ booking: b, tag, day, children }: { booking: PatientBookingDto; tag: boolean; day: string; children?: ReactNode }) {
  return (
    <>
      <div className="flex items-center gap-4">
        {b.therapist.photoUrl && <Portrait photoUrl={b.therapist.photoUrl} className="w-12" />}
        <div className="min-w-0 flex-1">
          <PendingLink href={`/account/bookings/${b.id}`} className={`${tapLink} app-open -my-1.5 text-lg leading-snug`}>
            {day}, {formatTime(b.startsAt)}
          </PendingLink>
          <p className="text-muted-foreground">{b.therapist.name}, {formatPlace(b).toLowerCase()}</p>
          {tag && <p><StatusText status={b.status} /></p>}
        </div>
      </div>
      {children}
    </>
  );
}

/** Today and tomorrow in words, everything else as a date. The year only when it is not this one. */
function nameOfDay(startsAt: string, today: string) {
  const day = indiaDate(startsAt);
  if (day === today) return "Today";
  if (day === addDays(today, 1)) return "Tomorrow";
  return day.slice(0, 4) === today.slice(0, 4) ? shortDay(day) : `${shortDay(day)} ${day.slice(0, 4)}`;
}

export function ComingSessions({ bookings, today }: { bookings: PatientBookingDto[]; today: string }) {
  return (
    <ul className="space-y-3">
      {bookings.map((b) => (
        <li key={b.id} className="app-tap app-card rounded-2xl border border-[#7d8fa0] bg-white p-4">
          <Row booking={b} tag={b.status === "held"} day={nameOfDay(b.startsAt, today)}><NextThing booking={b} /></Row>
        </li>
      ))}
    </ul>
  );
}

/** The latest few. A long history opens on request. */
export function PastSessions({ bookings, today }: { bookings: PatientBookingDto[]; today: string }) {
  const [all, setAll] = useState(false);
  return (
    <>
      <ul className="app-list divide-y">
        {(all ? bookings : bookings.slice(0, FIRST_PAST)).map((b) => (
          // A session that is over says so by standing here. Only the exceptions need a word.
          <li key={b.id} className="app-tap py-4 sm:first:pt-1">
            <Row booking={b} tag={b.status !== "confirmed" && b.status !== "completed"} day={nameOfDay(b.startsAt, today)} />
          </li>
        ))}
      </ul>
      {!all && bookings.length > FIRST_PAST && (
        <button type="button" className={quietButton} onClick={() => setAll(true)}>Show all {bookings.length}</button>
      )}
    </>
  );
}
