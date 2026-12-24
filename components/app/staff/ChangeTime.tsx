"use client";

import { useState, type FormEvent } from "react";
import type { ActionResult, CoordinatorSlotDto } from "@/lib/contracts";
import { indiaDate, indiaTime, longDay } from "@/lib/dates";
import { formatTime } from "@/lib/format";
import { changeMySlot, removeMySlot } from "@/server/actions/clinician";
import { changeSlot, removeSlot } from "@/server/actions/coordinator";
import { ActionError, type Failure } from "../ActionError";
import { DateField } from "../DateField";
import { TimeField } from "../TimeField";
import { FieldError } from "../Notice";
import { label, outlineButton, primaryButton, quietButton } from "../styles";
import { useAction } from "../useAction";

/** One open time: give it another day or hour, or take it away. */
export function ChangeTime({ slot, own, today, setBusy, onDone, onClose, onBook }: {
  slot: CoordinatorSlotDto;
  own: boolean;
  today: string;
  setBusy: (busy: boolean) => void;
  onDone: (message: string, date: string) => void;
  onClose: () => void;
  /** Only the admin books for patients. */
  onBook?: () => void;
}) {
  const { pending, run } = useAction();
  const before = { date: indiaDate(slot.startsAt), time: indiaTime(slot.startsAt) };
  const [date, setDate] = useState(before.date);
  const [time, setTime] = useState(before.time);
  const [now] = useState(() => indiaTime(Date.now()));
  const [error, setError] = useState<Failure | null>(null);
  const same = date === before.date && time === before.time;

  async function send(work: () => Promise<ActionResult<unknown>>, message: string, day: string) {
    setError(null);
    setBusy(true);
    const result = await run(work);
    setBusy(false);
    if (!result) return;
    if (result.ok) onDone(message, day);
    else setError(result.error);
  }

  function save(event: FormEvent) {
    event.preventDefault();
    if (same) return onClose();
    void send(() => (own ? changeMySlot : changeSlot)({ slotId: slot.id, date, time }), "Time changed.", date);
  }

  return (
    <form onSubmit={save} noValidate>
      <div className="grid grid-cols-2 gap-3">
        <div className="min-w-0">
          <label className={label} htmlFor="change-date">Date</label>
          <DateField id="change-date" min={today} value={date} onChange={setDate}
            aria-invalid={Boolean(error?.fields?.date)} aria-describedby="change-error" />
        </div>
        <div className="min-w-0">
          <label className={label} htmlFor="change-time">Time</label>
          <TimeField id="change-time" value={time} after={date === today ? now : ""} onChange={setTime}
            aria-invalid={Boolean(error?.fields?.time)} aria-describedby="change-error" />
        </div>
      </div>
      <FieldError id="change-error">{error?.fields?.date ?? error?.fields?.time}</FieldError>
      {error && !error.fields && (
        <div className="mt-4">
          <ActionError error={error} wording={{
            SLOT_OVERLAP: "This is too close to another time. Nothing was changed.",
            WRONG_STATE: "Someone has just booked this time.",
          }} />
        </div>
      )}
      <div className="mt-5 flex flex-wrap gap-3">
        <button className={primaryButton} disabled={pending}>{pending ? "Saving…" : "Save"}</button>
        <button type="button" className={outlineButton} disabled={pending}
          onClick={() => send(() => (own ? removeMySlot : removeSlot)({ slotId: slot.id }), `Removed ${longDay(before.date)}, ${formatTime(slot.startsAt)}.`, before.date)}>
          Remove time
        </button>
      </div>
      {onBook && <button type="button" className={`${quietButton} mt-4`} disabled={pending} onClick={onBook}>Book it for a patient</button>}
    </form>
  );
}
