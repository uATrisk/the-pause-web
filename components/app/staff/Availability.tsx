"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { CoordinatorSlotDto } from "@/lib/contracts";
import { addDays, indiaDate, longDay, shortDay } from "@/lib/dates";
import { formatDateTime, formatTime } from "@/lib/format";
import { removeSlot } from "@/server/actions/coordinator";
import { ActionError, type Failure } from "../ActionError";
import { Dialog } from "../Dialog";
import { Empty } from "../Empty";
import { Notice } from "../Notice";
import { dangerButton, field, label, outlineButton, primaryButton } from "../styles";
import { useAction } from "../useAction";
import { AddTimes, type SlotTherapist } from "./AddTimes";

export function Availability({ week, today, now, therapists, onlineEnabled, slots }: {
  week: string;
  today: string;
  now: string;
  therapists: SlotTherapist[];
  onlineEnabled: boolean;
  slots: CoordinatorSlotDto[];
}) {
  const router = useRouter();
  const remove = useAction();
  const [who, setWho] = useState("");
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState<CoordinatorSlotDto | null>(null);
  const [error, setError] = useState<Failure | null>(null);
  const [message, setMessage] = useState("");

  // Someone who is no longer published can still have times.
  const people = new Map([...therapists.map((t) => [t.id, t.name] as const), ...slots.map((s) => [s.therapistId, s.therapistName] as const)]);
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));

  async function confirmRemove() {
    if (!removing) return;
    setError(null);
    const result = await remove.run(() => removeSlot({ slotId: removing.id }));
    if (!result) return;
    if (!result.ok) {
      setError(result.error);
      if (result.error.code === "WRONG_STATE" || result.error.code === "NOT_FOUND") router.refresh();
      return;
    }
    setMessage(`Removed ${formatDateTime(removing.startsAt)}, ${removing.therapistName}.`);
    setRemoving(null);
    router.refresh();
  }

  return (
    <>
      <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
        <div className="max-sm:w-full">
          <label className={label} htmlFor="who">Therapist</label>
          <select id="who" className={`${field} sm:w-64`} value={who} onChange={(e) => setWho(e.target.value)}>
            <option value="">All therapists</option>
            {[...people].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </div>
        <button type="button" className={primaryButton} disabled={therapists.length === 0} onClick={() => { setMessage(""); setAdding(true); }}>
          Add times
        </button>
      </div>
      {message && <div className="mt-4"><Notice tone="success">{message}</Notice></div>}

      <p className="mt-6 font-heading text-xl">{shortDay(week)} to {shortDay(days[6])}</p>
      {people.size === 0 && <Empty sketch="chair" title="No therapists yet">Therapists have to be added and published first.</Empty>}
      {[...people].filter(([id]) => !who || id === who).map(([id, name]) => {
        const own = slots.filter((s) => s.therapistId === id);
        return (
          <section key={id} aria-label={name} className="mt-6">
            <h2 className="rounded-lg bg-secondary px-3 py-2 text-lg">{name}</h2>
            {own.length === 0 ? (
              <p className="px-3 py-4 text-muted-foreground">No times this week.</p>
            ) : (
              <ul className="mt-3 grid gap-x-3 gap-y-4 lg:grid-cols-7">
                {days.map((day) => {
                  const list = own.filter((s) => indiaDate(s.startsAt) === day);
                  return (
                    <li key={day} className={list.length === 0 ? "max-lg:hidden" : ""}>
                      <h3 className={`font-sans text-sm font-bold ${day === today ? "text-accent" : ""}`}>
                        {shortDay(day)}{day === today && ", today"}
                      </h3>
                      <ul className="mt-2 space-y-2">
                        {list.map((s) => (
                          <li key={s.id} className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 lg:flex-col lg:items-start lg:gap-0 ${s.booked ? "bg-[#d5e8f7]" : "border bg-white"}`}>
                            <span>
                              <strong className="block">{formatTime(s.startsAt)}</strong>
                              <span className="text-sm">{s.booked ? "Booked" : "Open"}, {s.format === "clinic" ? "clinic" : "online"}</span>
                            </span>
                            {!s.booked && s.startsAt > now && (
                              <button
                                type="button"
                                aria-label={`Remove ${longDay(day)}, ${formatTime(s.startsAt)}, ${name}`}
                                className="min-h-11 cursor-pointer text-sm font-bold text-accent underline underline-offset-4 hover:no-underline"
                                onClick={() => { setError(null); setMessage(""); setRemoving(s); }}
                              >
                                Remove
                              </button>
                            )}
                          </li>
                        ))}
                      </ul>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}

      <Dialog open={adding} onClose={() => setAdding(false)} title="Add times" busy={saving}>
        <AddTimes
          therapists={therapists}
          onlineEnabled={onlineEnabled}
          first={{ therapistId: who, date: week > today ? week : today }}
          today={today}
          setBusy={setSaving}
          onDone={(text, date) => {
            setAdding(false);
            setMessage(text);
            if (date < week || date > days[6]) router.push(`/coordinator/availability?week=${date}`);
            else router.refresh();
          }}
        />
      </Dialog>
      <Dialog open={removing !== null} onClose={() => setRemoving(null)} title="Remove this time?" busy={remove.pending}>
        {removing && (
          <>
            <p className="mb-5">
              <strong>{formatDateTime(removing.startsAt)}</strong>, {removing.therapistName}. Patients will no longer be able to book it.
            </p>
            <ActionError error={error} />
            <div className="mt-5 flex flex-wrap gap-3">
              <button type="button" className={dangerButton} disabled={remove.pending} onClick={confirmRemove}>
                {remove.pending ? "Removing…" : "Remove time"}
              </button>
              <button type="button" className={outlineButton} disabled={remove.pending} onClick={() => setRemoving(null)}>Keep it</button>
            </div>
          </>
        )}
      </Dialog>
    </>
  );
}
