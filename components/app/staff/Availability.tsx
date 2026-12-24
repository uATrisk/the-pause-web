"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { CoordinatorSlotDto } from "@/lib/contracts";
import { addDays } from "@/lib/dates";
import { Dialog } from "../Dialog";
import { Empty } from "../Empty";
import { Notice } from "../Notice";
import { field, primaryButton } from "../styles";
import { AddTimes, type SlotTherapist } from "./AddTimes";
import { BookForPatient } from "./BookForPatient";
import { ChangeTime } from "./ChangeTime";
import { DayPicker } from "./DayPicker";
import { WeekTimes } from "./WeekTimes";

/**
 * Seven days of times, from `week` on. With `one`, a single therapist's. Otherwise everyone's, with a choice of
 * therapist. `own` is a therapist changing their own times.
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
  const [adding, setAdding] = useState(false);
  const [changing, setChanging] = useState<CoordinatorSlotDto | null>(null);
  const [booking, setBooking] = useState<CoordinatorSlotDto | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  // Anyone who is not on the website shows only if they have times this week, or when chosen.
  const matching = therapists.filter((t) => (who ? t.id === who : t.bookable || slots.some((s) => s.therapistId === t.id)));
  const listed = one || matching.length === 0 ? therapists : matching;
  const sessions = own ? "/clinician/sessions/" : "/coordinator/bookings/";
  const start = week > today ? week : today;

  function add() {
    setMessage("");
    setAdding(true);
  }

  function change(slot: CoordinatorSlotDto) {
    setMessage("");
    setChanging(slot);
  }

  /** Shows the week where the time is now. */
  function done(text: string, date: string) {
    setAdding(false);
    setChanging(null);
    setBooking(null);
    setMessage(text);
    if (date < week || date > addDays(week, 6)) router.push(`${path}?week=${date}`);
    else router.refresh();
  }

  return (
    <>
      <DayPicker path={path} by="week" value={week} today={today}>
        <div className="flex gap-3 max-sm:w-full">
          {!one && (
            <select aria-label="Therapist" className={`${field} min-w-0 max-sm:flex-1 sm:w-56`} value={who} onChange={(e) => setWho(e.target.value)}>
              <option value="">All therapists</option>
              {therapists.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          )}
          <button type="button" className={`${primaryButton} shrink-0 ${one ? "max-sm:w-full" : ""}`} disabled={therapists.length === 0} onClick={add}>Add times</button>
        </div>
      </DayPicker>
      {message && <div className="mt-3"><Notice tone="success">{message}</Notice></div>}
      {therapists.length === 0 && <Empty sketch="chair" title="No therapists yet" />}
      {listed.map((t) => (
        <section key={t.id} aria-label={t.name} className={one ? "mt-5" : "mt-7"}>
          {!one && <h2 className="mb-2.5 text-xl">{t.name}</h2>}
          <WeekTimes
            name={one ? "" : t.name} from={week} today={today} now={now} everyDay={one} sessions={sessions}
            slots={slots.filter((s) => s.therapistId === t.id)}
            onChange={change}
          />
        </section>
      ))}

      <Dialog open={adding} onClose={() => setAdding(false)} title="Add times" busy={saving}>
        <AddTimes therapists={one ? listed : therapists} own={own} onlineEnabled={onlineEnabled} first={{ therapistId: who, date: start }} today={today} setBusy={setSaving} onDone={done} />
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
