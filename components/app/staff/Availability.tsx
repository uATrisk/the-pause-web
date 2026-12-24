"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { CoordinatorSlotDto } from "@/lib/contracts";
import { addDays, longDay, shortDay } from "@/lib/dates";
import { Dialog } from "../Dialog";
import { Empty } from "../Empty";
import { Notice } from "../Notice";
import { bar, field, primaryButton } from "../styles";
import { AddTimes, type SlotTherapist } from "./AddTimes";
import { BookForPatient } from "./BookForPatient";
import { ChangeTime } from "./ChangeTime";
import { WeekTimes } from "./WeekTimes";

/**
 * One week of times. With `one`, a single therapist's week, where every day has its own Add button.
 * Otherwise everyone's, with a choice of therapist. `own` is a therapist changing their own times.
 */
export function Availability({ path, first = "", one = false, own = false, week, today, now, therapists, onlineEnabled, slots }: {
  path: string;
  /** The therapist to start with, or "" for everyone. */
  first?: string;
  one?: boolean;
  own?: boolean;
  week: string;
  today: string;
  now: string;
  therapists: SlotTherapist[];
  onlineEnabled: boolean;
  slots: CoordinatorSlotDto[];
}) {
  const router = useRouter();
  const [who, setWho] = useState(first);
  const [adding, setAdding] = useState<string | null>(null);
  const [changing, setChanging] = useState<CoordinatorSlotDto | null>(null);
  const [booking, setBooking] = useState<CoordinatorSlotDto | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  // Anyone who is not on the website shows only if they have times this week, or when chosen.
  const matching = therapists.filter((t) => (who ? t.id === who : t.bookable || slots.some((s) => s.therapistId === t.id)));
  const listed = one || matching.length === 0 ? therapists : matching;
  const sessions = own ? "/clinician/sessions/" : "/coordinator/bookings/";
  const start = week > today ? week : today;

  function add(day: string) {
    setMessage("");
    setAdding(day);
  }

  function change(slot: CoordinatorSlotDto) {
    setMessage("");
    setChanging(slot);
  }

  /** Shows the week where the time is now. */
  function done(text: string, date: string) {
    setAdding(null);
    setChanging(null);
    setBooking(null);
    setMessage(text);
    if (date < week || date > addDays(week, 6)) router.push(`${path}?week=${date}`);
    else router.refresh();
  }

  return (
    <>
      {!one && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <select aria-label="Therapist" className={`${field} max-sm:flex-1 sm:w-64`} value={who} onChange={(e) => setWho(e.target.value)}>
            <option value="">All therapists</option>
            {therapists.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <button type="button" className={primaryButton} disabled={therapists.length === 0} onClick={() => add(start)}>Add times</button>
        </div>
      )}
      <p className="mt-5 font-heading text-xl tracking-[-0.04em]">{shortDay(week)} to {shortDay(addDays(week, 6))}</p>
      {message && <div className="mt-3"><Notice tone="success">{message}</Notice></div>}
      {therapists.length === 0 && <Empty sketch="chair" title="No therapists yet" />}
      {listed.map((t) => (
        <section key={t.id} aria-label={t.name} className={one ? "mt-1" : "mt-6"}>
          {!one && <h2 className={bar}>{t.name}</h2>}
          <WeekTimes
            name={one ? "" : t.name} week={week} today={today} now={now} sessions={sessions}
            slots={slots.filter((s) => s.therapistId === t.id)}
            onChange={change} onAdd={one ? add : undefined}
          />
        </section>
      ))}

      <Dialog open={adding !== null} onClose={() => setAdding(null)} title={one && adding ? longDay(adding) : "Add times"} busy={saving}>
        <AddTimes therapists={one ? listed : therapists} own={own} fixedDate={one} onlineEnabled={onlineEnabled} first={{ therapistId: who, date: adding ?? start }} today={today} setBusy={setSaving} onDone={done} />
      </Dialog>
      <Dialog open={changing !== null} onClose={() => setChanging(null)} title="Change this time" busy={saving}>
        {changing && <ChangeTime slot={changing} own={own} today={today} setBusy={setSaving} onDone={done} onClose={() => setChanging(null)} onBook={own ? undefined : () => { setBooking(changing); setChanging(null); }} />}
      </Dialog>
      <Dialog open={booking !== null} onClose={() => setBooking(null)} title="Book for a patient" busy={saving}>
        {booking && <BookForPatient slot={booking} setBusy={setSaving} onDone={done} />}
      </Dialog>
    </>
  );
}
