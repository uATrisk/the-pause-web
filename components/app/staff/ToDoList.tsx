"use client";

import { useState } from "react";
import type { ApplicationRowDto, OverviewDto } from "@/lib/contracts";
import { indiaDate, indiaToday, shortDay } from "@/lib/dates";
import { formatTime } from "@/lib/format";
import { PendingLink } from "../PendingLink";
import type { ToDo } from "./range";

const SHOWN = 8;

interface Item { key: string; what: string; name: string; href: string; more?: string }

function Arrow({ down = false }: { down?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`size-5 shrink-0 transition-transform duration-200 ${down ? "rotate-90" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m9.5 5.5 6 6.5-6 6.5" />
    </svg>
  );
}

/** Everything that waits for the admin, oldest first, on yellow paper. Where there is no room beside the day, it is one line until it is tapped. */
export function ToDoList({ items, forms, edits, emails }: {
  items: ToDo[];
  /** New therapists whose form waits for the admin. */
  forms: ApplicationRowDto[];
  edits: OverviewDto["editsWaiting"];
  emails: OverviewDto["emailsFailed"];
}) {
  const [open, setOpen] = useState(false);
  const [everything, setEverything] = useState(false);
  const today = indiaToday();
  const when = (at: string) => `${indiaDate(at) === today ? "today" : shortDay(indiaDate(at))}, ${formatTime(at)}`;
  const all: Item[] = [
    ...emails.map((e) => ({ key: `email-${e.bookingId}`, what: "An email did not go out", name: `Booking ${e.reference}`, href: `/coordinator/bookings/${e.bookingId}`, more: "Please tell the patient yourself." })),
    ...forms.map((f) => ({ key: f.id, what: "Check a new therapist", name: f.name, href: `/coordinator/therapists/forms/${f.id}` })),
    ...edits.map((e) => ({ key: `edit-${e.therapistId}`, what: "Check a changed profile", name: e.name, href: `/coordinator/therapists/${e.therapistId}` })),
    ...items.map(({ booking, what }) => ({
      key: booking.id + what, what, name: booking.patientName, href: `/coordinator/bookings/${booking.id}`,
      more: `${booking.therapistName}, ${when(booking.startsAt)}`,
    })),
  ];
  if (all.length === 0) return <p className="font-heading text-2xl tracking-[-0.035em] max-[1099px]:hidden">Nothing to do</p>;
  return (
    <section aria-labelledby="to-do">
      <h2 id="to-do" className="text-[2rem] leading-tight max-[1099px]:hidden">To do</h2>
      <button
        type="button" aria-expanded={open} aria-controls="to-do-list" onClick={() => setOpen(!open)}
        className="flex min-h-14 w-full cursor-pointer items-center justify-between text-left font-bold min-[1100px]:hidden"
      >
        {all.length === 1 ? "1 thing to do" : `${all.length} things to do`} <Arrow down={open} />
      </button>
      <ul id="to-do-list" className={`divide-y min-[1100px]:mt-2 ${open ? "max-[1099px]:border-t" : "max-[1099px]:hidden"}`}>
        {(everything ? all : all.slice(0, SHOWN)).map(({ key, what, name, href, more }) => (
          <li key={key} className="relative flex items-center gap-3 py-3">
            <span className="min-w-0 flex-1 leading-snug">
              <strong className="block">{what}</strong>
              <PendingLink href={href} className="break-words after:absolute after:inset-0 hover:underline hover:underline-offset-4">{name}</PendingLink>
              {more && <span className="block text-[0.92rem] text-[#3f4a45]">{more}</span>}
            </span>
            <Arrow />
          </li>
        ))}
        {all.length > SHOWN && !everything && (
          <li><button type="button" className="min-h-12 w-full cursor-pointer text-left font-bold underline decoration-1 underline-offset-4" onClick={() => setEverything(true)}>Show {all.length - SHOWN} more</button></li>
        )}
      </ul>
    </section>
  );
}
