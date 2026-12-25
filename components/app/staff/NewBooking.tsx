"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { CoordinatorSlotDto } from "@/lib/contracts";
import { Dialog } from "../Dialog";
import { Notice } from "../Notice";
import { PendingLink } from "../PendingLink";
import { SlotPicker } from "../SlotPicker";
import { field, inRow, label, outlineButton, primaryButton } from "../styles";
import { BookForPatient } from "./BookForPatient";

type Place = "clinic" | "online";
const PLACES: Record<Place, string> = { clinic: "At the clinic", online: "Online" };

/** For a patient who calls: therapist, time, then their details, without leaving the page. */
export function NewBooking({ slots, round = false }: { slots: CoordinatorSlotDto[]; /** Only a plus on a phone, beside the date. */ round?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [who, setWho] = useState("");
  const [place, setPlace] = useState<Place | null>(null);
  const [slot, setSlot] = useState<CoordinatorSlotDto | null>(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const people = [...new Map(slots.map((s) => [s.therapistId, s.therapistName]))];
  const therapistId = people.some(([id]) => id === who) ? who : (people[0]?.[0] ?? "");
  const own = slots.filter((s) => s.therapistId === therapistId);
  const places = (["clinic", "online"] as const).filter((p) => own.some((s) => s.format === p));
  const format = place && places.includes(place) ? place : places[0];
  const free = own.filter((s) => s.format === format);

  function start() {
    setMessage("");
    setSlot(null);
    setAsking(false);
    setOpen(true);
    // Somebody may have booked a time since this page was opened.
    router.refresh();
  }

  return (
    <>
      <button type="button" className={`${primaryButton} ${round ? "max-[760px]:w-12! max-[760px]:p-0!" : `${inRow} max-sm:flex-1`}`} onClick={start}>
        {round && <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 min-[761px]:hidden" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>}
        <span className={round ? "max-[760px]:sr-only" : ""}>New booking</span>
      </button>
      {message && <div className="fixed right-4 bottom-24 z-40 max-w-[calc(100vw-2rem)] shadow-lg min-[761px]:bottom-6"><Notice tone="success">{message}</Notice></div>}
      <Dialog open={open} onClose={() => setOpen(false)} title="New booking" busy={busy}>
        {people.length === 0 ? (
          <p>No therapist has a free time. <PendingLink href="/coordinator/availability" className="font-bold underline underline-offset-4">Add times</PendingLink> first.</p>
        ) : asking && slot ? (
          <>
            <BookForPatient slot={slot} setBusy={setBusy} onDone={(text) => { setOpen(false); setMessage(text); router.refresh(); setTimeout(() => setMessage(""), 6000); }} />
            <button type="button" className={`${outlineButton} mt-3`} disabled={busy} onClick={() => setAsking(false)}>Choose another time</button>
          </>
        ) : (
          <div className="space-y-5">
            <div className={`grid gap-3 ${places.length > 1 ? "sm:grid-cols-2" : ""}`}>
              <div>
                <label className={label} htmlFor="new-who">Therapist</label>
                <select id="new-who" className={field} value={therapistId} onChange={(e) => { setWho(e.target.value); setSlot(null); }}>
                  {people.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                </select>
              </div>
              {places.length > 1 && (
                <div>
                  <label className={label} htmlFor="new-place">Where</label>
                  <select id="new-place" className={field} value={format} onChange={(e) => { setPlace(e.target.value as Place); setSlot(null); }}>
                    {places.map((p) => <option key={p} value={p}>{PLACES[p]}</option>)}
                  </select>
                </div>
              )}
            </div>
            <SlotPicker key={therapistId + format} slots={free} value={slot} onChange={setSlot} />
            <button type="button" className={primaryButton} disabled={!slot} onClick={() => setAsking(true)}>Next: the patient</button>
          </div>
        )}
      </Dialog>
    </>
  );
}
