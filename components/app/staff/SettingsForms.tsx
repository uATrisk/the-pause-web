"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { changeRule } from "@/lib/clinic";
import type { ActionResult, ClinicDto, StaffTopicDto } from "@/lib/contracts";
import { NOT_SURE } from "@/lib/contracts";
import { addTopic, hideTopic, moveTopic, renameTopic, saveContact, saveHours, saveRule } from "@/server/actions/settings";
import { ActionError, type Failure } from "../ActionError";
import { Panel } from "../desk/Panel";
import { Dialog } from "../Dialog";
import { FieldError } from "../Notice";
import { field, inRow, label, outlineButton, primaryButton, quietButton } from "../styles";
import { useAction } from "../useAction";

/** One part of the settings, with its own button, so saving one never touches another. */
function useSaving<T>(send: () => Promise<ActionResult<T>>) {
  const router = useRouter();
  const { pending, run } = useAction();
  const [error, setError] = useState<Failure | null>(null);
  const [saved, setSaved] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSaved(false);
    const result = await run(send);
    if (!result) return;
    if (!result.ok) return setError(result.error);
    setSaved(true);
    router.refresh();
  }
  return { save, pending, wrong: error?.fields ?? {}, error, saved, changed: () => setSaved(false) };
}

function SaveRow({ pending, saved, error }: { pending: boolean; saved: boolean; error: Failure | null }) {
  return (
    <div className="space-y-3">
      {!error?.fields && <ActionError error={error} />}
      <div className="flex flex-wrap items-center gap-4">
        <button className={primaryButton} disabled={pending}>{pending ? "Saving…" : "Save"}</button>
        <span role="status" className="text-muted-foreground">{saved && !pending && "Saved. It is on the website now."}</span>
      </div>
    </div>
  );
}

function Text({ id, title, value, onChange, error, help, ...rest }: {
  id: string; title: string; value: string; onChange: (value: string) => void; error?: string; help?: ReactNode;
  type?: string; inputMode?: "numeric" | "url"; maxLength?: number; className?: string;
}) {
  const { className = "", ...input } = rest;
  return (
    <div className={className}>
      <label className={label} htmlFor={id}>{title}</label>
      <input id={id} {...input} autoComplete="off" className={field} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={Boolean(error)} aria-describedby={`${id}-help ${id}-error`} />
      {help && <p id={`${id}-help`} className="mt-1.5 text-sm text-muted-foreground">{help}</p>}
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}

export function ContactForm({ clinic }: { clinic: ClinicDto }) {
  const [typed, setTyped] = useState({
    street: clinic.street, city: clinic.city, state: clinic.state, postcode: clinic.postcode, mapsLink: clinic.mapsLink, phone: clinic.phoneDisplay,
  });
  const { save, wrong, changed, ...state } = useSaving(() => saveContact(typed));
  const props = (name: keyof typeof typed) => ({
    id: `clinic-${name}`, value: typed[name], error: wrong[name], onChange: (value: string) => { changed(); setTyped({ ...typed, [name]: value }); },
  });
  return (
    <Panel id="contact" title="Address and phone">
      <form onSubmit={save} noValidate className="space-y-4">
        <Text {...props("street")} title="Building and street" maxLength={200} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Text {...props("city")} title="City" maxLength={80} />
          <Text {...props("state")} title="State" maxLength={80} />
          <Text {...props("postcode")} title="PIN code" inputMode="numeric" maxLength={10} />
        </div>
        <Text {...props("mapsLink")} title="Google Maps link" inputMode="url" maxLength={500} help="In Google Maps, open the clinic, tap Share and copy the link." />
        <Text {...props("phone")} title="Phone and WhatsApp" type="tel" maxLength={20} help="Calls and WhatsApp messages from the website go to this number." />
        <SaveRow {...state} />
      </form>
    </Panel>
  );
}

export function HoursForm({ clinic }: { clinic: ClinicDto }) {
  const [hours, setHours] = useState(clinic.hours);
  const [paymentMethods, setPaymentMethods] = useState(clinic.paymentMethods);
  const { save, wrong, changed, ...state } = useSaving(() => saveHours({ hours, paymentMethods }));
  return (
    <Panel id="hours" title="Opening hours and payment">
      <form onSubmit={save} noValidate className="space-y-4">
        <div>
          <label className={label} htmlFor="clinic-hours">Opening hours</label>
          <textarea id="clinic-hours" rows={3} maxLength={220} className={field} placeholder={"Monday to Friday, 5 pm to 9 pm"} value={hours}
            onChange={(e) => { changed(); setHours(e.target.value); }} aria-invalid={Boolean(wrong.hours)} aria-describedby="clinic-hours-help clinic-hours-error" />
          <p id="clinic-hours-help" className="mt-1.5 text-sm text-muted-foreground">As patients should read it. Left empty, the website says “To be confirmed”.</p>
          <FieldError id="clinic-hours-error">{wrong.hours}</FieldError>
        </div>
        <div>
          <label className={label} htmlFor="clinic-ways">Ways to pay</label>
          <textarea id="clinic-ways" rows={2} maxLength={220} className={field} placeholder="UPI, cards and net banking" value={paymentMethods}
            onChange={(e) => { changed(); setPaymentMethods(e.target.value); }} aria-invalid={Boolean(wrong.paymentMethods)} aria-describedby="clinic-ways-error" />
          <FieldError id="clinic-ways-error">{wrong.paymentMethods}</FieldError>
        </div>
        <SaveRow {...state} />
      </form>
    </Panel>
  );
}

const HOURS = [0, 6, 12, 24, 48, 72];
const said = (hours: number) => (hours === 0 ? "Until the session starts" : hours >= 48 && hours % 24 === 0 ? `Until ${hours / 24} days before` : `Until ${hours} hours before`);

export function RuleForm({ clinic }: { clinic: ClinicDto }) {
  const [changeHours, setChangeHours] = useState(clinic.changeHours);
  const [maxMoves, setMaxMoves] = useState(clinic.maxMoves);
  const { save, wrong, changed, ...state } = useSaving(() => saveRule({ changeHours, maxMoves }));
  const choices = [...new Set([...HOURS, clinic.changeHours])].sort((a, b) => a - b);
  return (
    <Panel id="rule" title="Changing and cancelling">
      <form onSubmit={save} noValidate className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={label} htmlFor="rule-hours">Patients can change or cancel online</label>
            <select id="rule-hours" className={field} value={changeHours} onChange={(e) => { changed(); setChangeHours(Number(e.target.value)); }} aria-invalid={Boolean(wrong.changeHours)} aria-describedby="rule-error">
              {choices.map((h) => <option key={h} value={h}>{said(h)}</option>)}
            </select>
          </div>
          <div>
            <label className={label} htmlFor="rule-moves">How often they can move one session</label>
            <select id="rule-moves" className={field} value={maxMoves} onChange={(e) => { changed(); setMaxMoves(Number(e.target.value)); }} aria-invalid={Boolean(wrong.maxMoves)} aria-describedby="rule-error">
              {Array.from({ length: 11 }, (_, n) => <option key={n} value={n}>{n === 0 ? "Not at all" : n === 1 ? "Once" : `${n} times`}</option>)}
            </select>
          </div>
        </div>
        <FieldError id="rule-error">{wrong.changeHours ?? wrong.maxMoves}</FieldError>
        <p className="rounded-xl bg-secondary px-4 py-3">Patients read: “{changeRule({ changeHours })}” Whoever cancels in time gets the full fee back. You can always change or cancel for them.</p>
        <SaveRow {...state} />
      </form>
    </Panel>
  );
}

function Arrow({ up = false }: { up?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={up ? "M5.500 14.500l6.500-6 6.500 6" : "M5.500 9.500l6.500 6 6.500-6"} />
    </svg>
  );
}

const small = "grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg transition-colors duration-200 hover:bg-secondary disabled:cursor-default disabled:opacity-25 disabled:hover:bg-transparent";

/** The topics patients choose from, and therapists tick in their profile. */
export function TopicsForm({ topics }: { topics: StaffTopicDto[] }) {
  const router = useRouter();
  const { pending, run } = useAction();
  const [adding, setAdding] = useState("");
  const [editing, setEditing] = useState<StaffTopicDto | null>(null);
  const [words, setWords] = useState("");
  const [error, setError] = useState<Failure | null>(null);
  const movable = topics.filter((t) => t.slug !== NOT_SURE);

  async function send<T>(work: () => Promise<ActionResult<T>>, done?: () => void) {
    setError(null);
    const result = await run(work);
    if (!result) return;
    if (!result.ok) return setError(result.error);
    done?.();
    router.refresh();
  }

  const about = (t: StaffTopicDto) =>
    t.hidden ? "Hidden" : t.slug === NOT_SURE ? "Always last. Patients can also write their own words." : t.therapists === 0 ? "No therapist has it, so patients don’t see it" : t.therapists === 1 ? "1 therapist" : `${t.therapists} therapists`;

  return (
    <Panel id="topics" title="Topics" flush>
      <p className="px-5 pb-3 text-muted-foreground">Patients choose from these when they book, and therapists tick the ones they help with.</p>
      <ul className="divide-y border-y">
        {topics.map((t) => {
          const place = movable.indexOf(t);
          return (
            <li key={t.slug} className="flex items-center gap-1 py-1.5 pr-2 pl-5">
              <span className={`min-w-0 flex-1 py-1 ${t.hidden ? "opacity-65" : ""}`}>
                <strong className="block break-words">{t.label}</strong>
                <span className="block text-sm text-muted-foreground">{about(t)}</span>
              </span>
              <button type="button" className={`${quietButton} px-2`} aria-label={`Change ${t.label}`} disabled={pending} onClick={() => { setError(null); setWords(t.label); setEditing(t); }}>Change</button>
              {place >= 0 && (
                <span className="flex">
                  <button type="button" className={small} aria-label={`Move ${t.label} up`} disabled={pending || place === 0} onClick={() => send(() => moveTopic({ slug: t.slug, by: -1 }))}><Arrow up /></button>
                  <button type="button" className={small} aria-label={`Move ${t.label} down`} disabled={pending || place === movable.length - 1} onClick={() => send(() => moveTopic({ slug: t.slug, by: 1 }))}><Arrow /></button>
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <form className="px-5 py-4" noValidate onSubmit={(event) => { event.preventDefault(); void send(() => addTopic({ label: adding }), () => setAdding("")); }}>
        <label className={label} htmlFor="new-topic">Add a topic</label>
        <div className="flex gap-3">
          <input id="new-topic" className={field} autoComplete="off" maxLength={80} value={adding} onChange={(e) => setAdding(e.target.value)}
            aria-invalid={Boolean(!editing && error?.fields?.label)} aria-describedby="new-topic-error" />
          <button className={`${outlineButton} ${inRow} shrink-0`} disabled={pending || !adding.trim()}>Add</button>
        </div>
        <FieldError id="new-topic-error">{editing ? undefined : error?.fields?.label}</FieldError>
        {!editing && !error?.fields && <div className="mt-3 empty:hidden"><ActionError error={error} /></div>}
      </form>

      <Dialog open={editing !== null} onClose={() => setEditing(null)} title="Change this topic" busy={pending}>
        {editing && (
          <form noValidate onSubmit={(event) => { event.preventDefault(); void send(() => renameTopic({ slug: editing.slug, label: words }), () => setEditing(null)); }}>
            <label className={label} htmlFor="topic-words">Words</label>
            <input id="topic-words" className={field} autoComplete="off" maxLength={80} value={words} onChange={(e) => setWords(e.target.value)}
              aria-invalid={Boolean(error?.fields?.label)} aria-describedby="topic-words-help topic-words-error" />
            <p id="topic-words-help" className="mt-1.5 text-sm text-muted-foreground">Earlier bookings show the new words too. For a different topic, hide this one and add a new one.</p>
            <FieldError id="topic-words-error">{error?.fields?.label}</FieldError>
            {!error?.fields && <div className="mt-3 empty:hidden"><ActionError error={error} /></div>}
            <div className="mt-5 flex flex-wrap gap-3">
              <button className={primaryButton} disabled={pending}>{pending ? "Saving…" : "Save"}</button>
              {editing.slug !== NOT_SURE && (
                <button type="button" className={outlineButton} disabled={pending} onClick={() => send(() => hideTopic({ slug: editing.slug, hidden: !editing.hidden }), () => setEditing(null))}>
                  {editing.hidden ? "Show it again" : "Hide it from patients"}
                </button>
              )}
            </div>
          </form>
        )}
      </Dialog>
    </Panel>
  );
}
