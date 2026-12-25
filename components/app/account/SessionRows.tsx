"use client";

import { useState } from "react";
import type { PatientBookingDto } from "@/lib/contracts";
import { addDays, indiaDate, longDay, shortDay } from "@/lib/dates";
import { formatPlace, formatTime } from "@/lib/format";
import { useClinic } from "../ClinicProvider";
import { PendingLink } from "../PendingLink";
import { Portrait } from "../Portrait";
import { StatusText } from "../StatusText";
import { outlineButton, primaryButton, quietButton, tapLink } from "../styles";
import { DayTile } from "./DayTile";

const FIRST_PAST = 5;
const lightButton = "relative inline-flex min-h-12 items-center justify-center rounded-full bg-[#fffaf0] px-6 font-bold text-primary transition-colors duration-200 hover:bg-white max-sm:w-full";

/** The session that is on, or about to begin. It stands above everything else. */
export function SessionNow({ booking: b, started }: { booking: PatientBookingDto; started: boolean }) {
  const { mapsLink } = useClinic();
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
        {b.format === "online" ? <PendingLink href={page} className={lightButton}>Join session</PendingLink> : (
          <>
            <a href={mapsLink} target="_blank" rel="noopener noreferrer" className={lightButton}>Open in Google Maps</a>
            <PendingLink href={page} className="relative inline-flex min-h-11 items-center font-bold underline decoration-1 underline-offset-4">Details</PendingLink>
          </>
        )}
      </div>
    </section>
  );
}

const named = (startsAt: string, today: string) => {
  const day = indiaDate(startsAt);
  return day === today ? "Today" : day === addDays(today, 1) ? "Tomorrow" : null;
};

/** Today and tomorrow in words, everything else as a date. The year only when it is not this one. */
function nameOfDay(startsAt: string, today: string) {
  const day = indiaDate(startsAt);
  return named(startsAt, today) ?? (day.slice(0, 4) === today.slice(0, 4) ? shortDay(day) : `${shortDay(day)} ${day.slice(0, 4)}`);
}

/** The next session, large enough to read at a glance, with the one thing to do about it. */
function NextSession({ booking: b, today }: { booking: PatientBookingDto; today: string }) {
  const page = `/account/bookings/${b.id}`;
  const near = named(b.startsAt, today);
  return (
    <div className="rounded-3xl border border-line bg-white p-5 sm:p-7">
      <p className="font-heading text-[1.7rem] leading-[1.1] tracking-[-0.04em]">{near ? `${near}, ${shortDay(indiaDate(b.startsAt)).split(", ")[1]}` : longDay(indiaDate(b.startsAt))}</p>
      <p className="mt-1 text-lg font-bold">{formatTime(b.startsAt)} to {formatTime(b.endsAt)}</p>
      <div className="mt-4 flex items-center gap-3.5 border-t pt-4">
        {b.therapist.photoUrl && <Portrait photoUrl={b.therapist.photoUrl} className="w-12" />}
        <div className="min-w-0">
          <p className="font-bold break-words">{b.therapist.name}</p>
          <p className="text-muted-foreground">{formatPlace(b)}</p>
          {b.status === "held" && <p><StatusText status={b.status} /></p>}
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-1">
        {b.status === "held" && b.holdExpiresAt
          ? <PendingLink href={page} className={`${primaryButton} relative`}>Finish paying by {formatTime(b.holdExpiresAt)}</PendingLink>
          : <PendingLink href={page} className={`${outlineButton} relative`}>See this session</PendingLink>}
        {b.status === "confirmed" && !b.intakeSubmitted && (
          <PendingLink href={`${page}/intake`} className={`${tapLink} max-sm:mx-auto max-sm:-mb-2`}>Questions before it (optional)</PendingLink>
        )}
      </div>
    </div>
  );
}

const list = "divide-y overflow-hidden rounded-2xl border border-line bg-white";

function Row({ booking: b, today, tag }: { booking: PatientBookingDto; today: string; tag: boolean }) {
  const near = named(b.startsAt, today);
  const day = nameOfDay(b.startsAt, today);
  return (
    <li className="app-tap flex gap-4 p-4">
      <DayTile date={indiaDate(b.startsAt)} />
      <div className="min-w-0 flex-1 self-center leading-snug">
        <PendingLink href={`/account/bookings/${b.id}`} className={`${tapLink} app-open -my-2.5 text-lg`}>
          {/* The leaf beside it shows the date. */}
          <span><span className={near ? "" : "sr-only"}>{day}, </span>{formatTime(b.startsAt)}</span>
        </PendingLink>
        <p className="mt-0.5 break-words">{b.therapist.name}</p>
        <p className="text-muted-foreground">{formatPlace(b)}</p>
        {tag && <p className="mt-0.5"><StatusText status={b.status} /></p>}
      </div>
    </li>
  );
}

export function ComingSessions({ bookings: [next, ...later], today }: { bookings: PatientBookingDto[]; today: string }) {
  return (
    <>
      <ul><li><NextSession booking={next} today={today} /></li></ul>
      {later.length > 0 && (
        <>
          <h3 className="mt-6 mb-2.5 font-sans text-base font-bold tracking-normal">After that</h3>
          <ul className={list}>{later.map((b) => <Row key={b.id} booking={b} today={today} tag={b.status === "held"} />)}</ul>
        </>
      )}
    </>
  );
}

/** The latest few. A long history opens on request. */
export function PastSessions({ bookings, today }: { bookings: PatientBookingDto[]; today: string }) {
  const [all, setAll] = useState(false);
  return (
    <>
      {/* A session that is over says so by standing here. Only the exceptions need a word. */}
      <ul className={list}>
        {(all ? bookings : bookings.slice(0, FIRST_PAST)).map((b) => (
          <Row key={b.id} booking={b} today={today} tag={b.status !== "confirmed" && b.status !== "completed"} />
        ))}
      </ul>
      {!all && bookings.length > FIRST_PAST && (
        <button type="button" className={`${quietButton} mt-1`} onClick={() => setAll(true)}>Show all {bookings.length}</button>
      )}
    </>
  );
}
