"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { CoordinatorSlotDto } from "@/lib/contracts";
import { indiaDate, longDay } from "@/lib/dates";
import { formatTime } from "@/lib/format";
import { Dialog } from "../Dialog";
import { PLACE } from "../words";
import { BookForPatient } from "./BookForPatient";

/** A free time in the day. One tap books it for someone who called. */
export function BookTime({ slot }: { slot: CoordinatorSlotDto }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <button type="button" className="day-open day-name cursor-pointer text-left" onClick={() => setOpen(true)}>
        <span className="sr-only">Book </span>{formatTime(slot.startsAt)} <span className="ml-1 font-normal">Free</span>
        <span className="sr-only">, {longDay(indiaDate(slot.startsAt))}, {slot.therapistName}, {PLACE[slot.format].toLowerCase()}</span>
      </button>
      <svg viewBox="0 0 24 24" aria-hidden="true" className="day-mark size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
      <Dialog open={open} onClose={() => setOpen(false)} title="Book for a patient" busy={busy}>
        <BookForPatient slot={slot} setBusy={setBusy} onDone={() => { setOpen(false); router.refresh(); }} />
      </Dialog>
    </>
  );
}
