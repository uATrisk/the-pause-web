"use client";

import { useId, useState, type FormEvent } from "react";
import type { SessionFormat, StaffTherapistDto } from "@/lib/contracts";
import { GAP_MINUTES, MAX_REPEAT_WEEKS, SLOT_WINDOW_DAYS } from "@/lib/policy";
import { createMySlots } from "@/server/actions/clinician";
import { createSlots } from "@/server/actions/coordinator";
import { ActionError, type Failure } from "../ActionError";
import { indiaTime } from "@/lib/dates";
import { DateField } from "../DateField";
import { TimeField } from "../TimeField";
import { FieldError } from "../Notice";
import { field, label, primaryButton, quietButton } from "../styles";
import { useAction } from "../useAction";
import { PLACE } from "../words";

/** Only what this screen needs. */
export type SlotTherapist = Pick<StaffTherapistDto, "id" | "name" | "sessionMinutes" | "feeClinicPaise" | "feeOnlinePaise" | "bookable">;

const MAX_TIMES = 20;

/** The next start time that fits, or none when that is tomorrow. */
function laterBy(time: string, minutes: number) {
  const [h, m] = time.split(":").map(Number);
  const next = Math.ceil((h * 60 + m + minutes) / 5) * 5;
  return next < 24 * 60 ? `${String(Math.floor(next / 60)).padStart(2, "0")}:${String(next % 60).padStart(2, "0")}` : "";
}

export function AddTimes({ therapists, own, onlineEnabled, first, today, setBusy, onDone }: {
  therapists: SlotTherapist[];
  /** A therapist adding their own times. */
  own: boolean;
  onlineEnabled: boolean;
  /** What the person has already chosen by where they tapped. */
  first: { therapistId: string; date: string; place?: SessionFormat };
  today: string;
  setBusy: (busy: boolean) => void;
  onDone: (message: string, date: string) => void;
}) {
  const id = useId();
  const { pending, run } = useAction();
  const [therapistId, setTherapistId] = useState(therapists.some((t) => t.id === first.therapistId) ? first.therapistId : therapists[0].id);
  const [wanted, setWanted] = useState<SessionFormat>(first.place ?? "clinic");
  const [date, setDate] = useState(first.date);
  const [times, setTimes] = useState([""]);
  const [now] = useState(() => indiaTime(Date.now()));
  const [weeks, setWeeks] = useState(1);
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
    const input = { format, date, startTimes: times.filter(Boolean), weeks };
    const result = await run(() =>
      own ? createMySlots(input) : createSlots({ ...input, therapistId: therapist.id })
    );
    setBusy(false);
    if (!result) return;
    if (!result.ok) return setError(result.error);
    const { created } = result.data;
    onDone(`${created === 1 ? "1 time" : `${created} times`} added.`, date);
  }

  return (
    <form onSubmit={save} noValidate className="space-y-5">
      {therapists.length > 1 && <div>
        <label className={label} htmlFor={`${id}-who`}>Therapist</label>
        <select id={`${id}-who`} className={field} value={therapist.id} onChange={(e) => setTherapistId(e.target.value)}>
          {therapists.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </div>}
      {formats.length > 1 && (
        <fieldset>
          <legend className={label}>Where</legend>
          <div className="flex flex-wrap gap-x-6 max-sm:gap-x-3">
            {formats.map((f) => (
              <label key={f} className="flex min-h-11 cursor-pointer items-center gap-2.5 max-sm:min-h-12 max-sm:flex-1 max-sm:rounded-xl max-sm:border max-sm:border-[#7d8fa0] max-sm:bg-white max-sm:px-3 max-sm:has-checked:border-primary max-sm:has-checked:bg-[#e6f0f7]">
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
        <DateField id={`${id}-date`} min={today} value={date} onChange={setDate}
          aria-invalid={Boolean(error?.fields?.date)} aria-describedby={`${id}-date-error`} />
        <FieldError id={`${id}-date-error`}>{error?.fields?.date}</FieldError>
      </div>
      <fieldset aria-describedby={`${id}-times-help ${id}-times-error`}>
        <legend className={label}>Start times</legend>
        <p id={`${id}-times-help`} className="mb-3 text-sm text-muted-foreground">
          {therapist.sessionMinutes} minutes each, with at least {GAP_MINUTES} minutes in between
        </p>
        <div className={`grid grid-cols-1 gap-2 ${times.length > 1 ? "sm:grid-cols-2" : ""}`}>
          {times.map((time, i) => (
            <div key={i} className="flex items-center gap-1">
              <TimeField aria-label={`Start time ${i + 1}`} value={time} after={date === today ? now : ""} aria-invalid={Boolean(timeError)}
                onChange={(chosen) => { setTimes(times.map((t, n) => (n === i ? chosen : t))); setError(null); }} />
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
          <button type="button" className={`${quietButton} mt-1`} onClick={() => setTimes([...times, laterBy(times[times.length - 1], apart)])}>Add another time</button>
        )}
      </fieldset>
      <div>
        <label className={label} htmlFor={`${id}-weeks`}>Repeat</label>
        <select id={`${id}-weeks`} className={field} value={weeks} onChange={(e) => setWeeks(Number(e.target.value))}>
          <option value={1}>Only this day</option>
          {[4, 8, MAX_REPEAT_WEEKS].map((n) => <option key={n} value={n}>Every week, {n} weeks</option>)}
        </select>
        <p className="mt-1.5 text-sm text-muted-foreground">Patients see times up to {SLOT_WINDOW_DAYS / 7} weeks ahead.</p>
      </div>
      {!(error?.code === "INVALID_INPUT" && error.fields) && (
        <ActionError
          error={error}
          wording={{ SLOT_OVERLAP: `One of these is too close to another time. Start times must be at least ${apart} minutes apart. Nothing was saved.` }}
        />
      )}
      <button className={primaryButton} disabled={pending}>{pending ? "Saving…" : "Save times"}</button>
    </form>
  );
}
