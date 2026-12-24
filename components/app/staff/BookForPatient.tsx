"use client";

import { useState, type FormEvent } from "react";
import type { CoordinatorSlotDto } from "@/lib/contracts";
import { indiaDate, longDay } from "@/lib/dates";
import { formatTime } from "@/lib/format";
import { bookForPatient } from "@/server/actions/coordinator";
import { ActionError, type Failure } from "../ActionError";
import { Check } from "../booking/Check";
import { FieldError } from "../Notice";
import { field, label, primaryButton } from "../styles";
import { useAction } from "../useAction";
import { PLACE } from "../words";

/** For someone who called or sent a message. The time is then theirs, like any other booking. */
export function BookForPatient({ slot, setBusy, onDone }: {
  slot: CoordinatorSlotDto;
  setBusy: (busy: boolean) => void;
  onDone: (message: string, date: string) => void;
}) {
  const { pending, run } = useAction();
  const [typed, setTyped] = useState({ fullName: "", phone: "", email: "" });
  const [audioOnly, setAudioOnly] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<Failure | null>(null);
  const day = indiaDate(slot.startsAt);

  async function save(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const result = await run(() => bookForPatient({ slotId: slot.id, ...typed, audioOnly, agreed }));
    setBusy(false);
    if (!result) return;
    if (!result.ok) return setError(result.error);
    onDone(`Booked for ${result.data.patientName}.`, day);
  }

  const input = (name: keyof typeof typed, title: string, type: string) => (
    <div>
      <label className={label} htmlFor={`for-${name}`}>{title}</label>
      <input
        id={`for-${name}`} type={type} autoComplete="off" maxLength={name === "phone" ? 20 : 100} className={field}
        value={typed[name]} onChange={(e) => setTyped({ ...typed, [name]: e.target.value })}
        aria-invalid={Boolean(error?.fields?.[name])} aria-describedby={`for-${name}-error`}
      />
      <FieldError id={`for-${name}-error`}>{error?.fields?.[name]}</FieldError>
    </div>
  );

  return (
    <form onSubmit={save} noValidate className="space-y-4">
      <p><strong>{longDay(day)}, {formatTime(slot.startsAt)}</strong><br />{slot.therapistName}, {PLACE[slot.format].toLowerCase()}. No online payment.</p>
      {slot.format === "online" && <SoundRadios value={audioOnly} onChange={setAudioOnly} />}
      {input("fullName", "Patient’s name", "text")}
      {input("phone", "Mobile number", "tel")}
      {input("email", "Email", "email")}
      <Check id="for-agreed" checked={agreed} onChange={setAgreed} error={error?.fields?.agreed}>They are 18 or older, and agree to the session and the privacy notice.</Check>
      <div className="empty:hidden">
        {!error?.fields && <ActionError error={error} wording={{ BOOKING_CLASH: "This person already has a session at that time.", SLOT_TAKEN: "Someone has just booked this time." }} />}
      </div>
      <button className={primaryButton} disabled={pending}>{pending ? "Booking…" : "Book"}</button>
    </form>
  );
}

function SoundRadios({ value, onChange }: { value: boolean; onChange: (audioOnly: boolean) => void }) {
  return (
    <fieldset className="flex flex-wrap gap-x-6">
      <legend className="sr-only">Video or audio only</legend>
      {[false, true].map((audioOnly) => (
        <label key={String(audioOnly)} className="flex min-h-11 cursor-pointer items-center gap-2.5">
          <input type="radio" name="for-sound" className="size-5 accent-primary" checked={value === audioOnly} onChange={() => onChange(audioOnly)} />
          {audioOnly ? "Audio only" : "Video"}
        </label>
      ))}
    </fieldset>
  );
}
