"use client";

import { useId, useState, type FormEvent } from "react";
import type { SessionFormat, TherapistDto } from "@/lib/contracts";
import { longDay } from "@/lib/dates";
import { GAP_MINUTES } from "@/lib/policy";
import { createSlots } from "@/server/actions/coordinator";
import { ActionError, type Failure } from "../ActionError";
import { FieldError } from "../Notice";
import { field, label, primaryButton, quietButton } from "../styles";
import { useAction } from "../useAction";
import { PLACE } from "../words";

/** Only what this screen needs. The topics a therapist covers never reach the coordinator's browser. */
export type SlotTherapist = Pick<TherapistDto, "id" | "name" | "sessionMinutes" | "feeClinicPaise" | "feeOnlinePaise">;

const MAX_TIMES = 20;

export function AddTimes({ therapists, onlineEnabled, first, today, setBusy, onDone }: {
  therapists: SlotTherapist[];
  onlineEnabled: boolean;
  first: { therapistId: string; date: string };
  today: string;
  setBusy: (busy: boolean) => void;
  onDone: (message: string, date: string) => void;
}) {
  const id = useId();
  const { pending, run } = useAction();
  const [therapistId, setTherapistId] = useState(therapists.some((t) => t.id === first.therapistId) ? first.therapistId : therapists[0].id);
  const [wanted, setWanted] = useState<SessionFormat>("clinic");
  const [date, setDate] = useState(first.date);
  const [times, setTimes] = useState([""]);
  const [error, setError] = useState<Failure | null>(null);

  const therapist = therapists.find((t) => t.id === therapistId) ?? therapists[0];
  const formats: SessionFormat[] = [
    ...(therapist.feeClinicPaise !== null ? (["clinic"] as const) : []),
    ...(onlineEnabled && therapist.feeOnlinePaise !== null ? (["online"] as const) : []),
  ];
  const format = formats.includes(wanted) ? wanted : (formats[0] ?? "clinic");
  const apart = therapist.sessionMinutes + GAP_MINUTES;
  const timeError =
    error?.fields?.startTimes ?? Object.entries(error?.fields ?? {}).find(([name]) => name.startsWith("startTimes."))?.[1];

  async function save(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const result = await run(() =>
      createSlots({ therapistId: therapist.id, format, date, startTimes: times.filter(Boolean) })
    );
    setBusy(false);
    if (!result) return;
    if (!result.ok) return setError(result.error);
    const { created } = result.data;
    onDone(`${created === 1 ? "1 time" : `${created} times`} added for ${therapist.name} on ${longDay(date)}.`, date);
  }

  return (
    <form onSubmit={save} noValidate className="space-y-5">
      <div>
        <label className={label} htmlFor={`${id}-who`}>Therapist</label>
        <select id={`${id}-who`} className={field} value={therapist.id} onChange={(e) => setTherapistId(e.target.value)}>
          {therapists.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </div>
      {formats.length > 1 && (
        <fieldset>
          <legend className={label}>Place</legend>
          <div className="flex flex-wrap gap-x-6">
            {formats.map((f) => (
              <label key={f} className="flex min-h-11 cursor-pointer items-center gap-2.5">
                <input type="radio" name={`${id}-place`} className="size-5 accent-primary" checked={format === f} onChange={() => setWanted(f)} />
                {PLACE[f]}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <FieldError id={`${id}-place-error`}>{error?.fields?.format}</FieldError>
      <div>
        <label className={label} htmlFor={`${id}-date`}>Date</label>
        <input id={`${id}-date`} type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} className={field}
          aria-invalid={Boolean(error?.fields?.date)} aria-describedby={`${id}-date-error`} />
        <FieldError id={`${id}-date-error`}>{error?.fields?.date}</FieldError>
      </div>
      <fieldset aria-describedby={`${id}-times-help ${id}-times-error`}>
        <legend className={label}>Start times</legend>
        <p id={`${id}-times-help`} className="mb-3 text-sm text-muted-foreground">
          Each session is {therapist.sessionMinutes} minutes, with a {GAP_MINUTES}-minute gap after it.
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {times.map((time, i) => (
            <div key={i} className="flex items-center gap-1">
              <input type="time" aria-label={`Start time ${i + 1}`} value={time} className={field} aria-invalid={Boolean(timeError)}
                onChange={(e) => setTimes(times.map((t, n) => (n === i ? e.target.value : t)))} />
              {times.length > 1 && (
                <button type="button" aria-label={`Remove start time ${i + 1}`} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-xl hover:bg-secondary"
                  onClick={() => setTimes(times.filter((_, n) => n !== i))}>
                  <span aria-hidden="true">×</span>
                </button>
              )}
            </div>
          ))}
        </div>
        <FieldError id={`${id}-times-error`}>{timeError}</FieldError>
        {times.length < MAX_TIMES && (
          <button type="button" className={`${quietButton} mt-1`} onClick={() => setTimes([...times, ""])}>Add another time</button>
        )}
      </fieldset>
      {!(error?.code === "INVALID_INPUT" && error.fields) && (
        <ActionError
          error={error}
          wording={{ SLOT_OVERLAP: `One of these times is too close to another one. ${therapist.name}'s start times must be at least ${apart} minutes apart. Nothing was saved, and your times are still here to change.` }}
        />
      )}
      <button className={primaryButton} disabled={pending}>{pending ? "Saving…" : "Save times"}</button>
    </form>
  );
}
