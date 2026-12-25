"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ActionResult, StaffTopicDto } from "@/lib/contracts";
import { NOT_SURE } from "@/lib/contracts";
import { addTopic, deleteTopic, hideTopic, moveTopic, renameTopic, saveWords } from "@/server/actions/settings";
import { ActionError, type Failure } from "../ActionError";
import { Panel } from "../desk/Panel";
import { Switch } from "../desk/Switch";
import { Dialog } from "../Dialog";
import { FieldError } from "../Notice";
import { field, inRow, label, outlineButton, primaryButton, quietButton } from "../styles";
import { useAction } from "../useAction";

type Open = { what: "rename" | "remove" | "delete"; topic: StaffTopicDto };

function Arrow({ up = false }: { up?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={up ? "M5.500 14.500l6.500-6 6.500 6" : "M5.500 9.500l6.500 6 6.500-6"} />
    </svg>
  );
}

function Pencil() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="ml-1.5 inline size-4 align-[-0.1em] text-muted-foreground" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4.500 19.500l1.100-4.300L16.300 4.500a1.900 1.900 0 0 1 2.700 0l.5.5a1.900 1.900 0 0 1 0 2.700L8.800 18.400z" />
    </svg>
  );
}

const small = "grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg transition-colors duration-200 hover:bg-secondary disabled:cursor-default disabled:opacity-25 disabled:hover:bg-transparent";

/** The topics patients choose from and therapists tick in their profile, and whether patients can write their own words. */
export function TopicsForm({ topics, ownWords }: { topics: StaffTopicDto[]; ownWords: boolean }) {
  const router = useRouter();
  const { pending, run } = useAction();
  /** null while the box for a new topic is closed. */
  const [adding, setAdding] = useState<string | null>(null);
  const [open, setOpen] = useState<Open | null>(null);
  const [words, setWords] = useState("");
  const [error, setError] = useState<Failure | null>(null);
  const shown = topics.filter((t) => !t.hidden);
  const removed = topics.filter((t) => t.hidden);
  const movable = shown.filter((t) => t.slug !== NOT_SURE);

  async function send<T>(work: () => Promise<ActionResult<T>>, done?: () => void) {
    setError(null);
    const result = await run(work);
    if (!result) return;
    if (!result.ok) return setError(result.error);
    done?.();
    router.refresh();
  }

  function ask(what: Open["what"], topic: StaffTopicDto) {
    setError(null);
    setWords(topic.label);
    setOpen({ what, topic });
  }

  const close = () => setOpen(null);
  const about = (t: StaffTopicDto) =>
    t.slug === NOT_SURE ? "Always last, so everyone can book" : t.therapists === 0 ? "No therapist has it, so patients don’t see it" : t.therapists === 1 ? "1 therapist" : `${t.therapists} therapists`;
  const wrong = error?.fields?.label;
  const failed = <div className="mt-3 empty:hidden"><ActionError error={error?.fields ? null : error} /></div>;

  return (
    <Panel id="topics" title="Topics">
      <p className="pb-3 text-muted-foreground">Patients choose from these when they book, and therapists tick the ones they help with.</p>
      <ul className="divide-y border-y">
        {shown.map((t) => {
          const place = movable.indexOf(t);
          return (
            <li key={t.slug} className="flex min-h-16 items-center gap-1 py-1.5">
              <button type="button" className="group min-w-0 flex-1 cursor-pointer py-1 text-left" disabled={pending} onClick={() => ask("rename", t)}>
                <span className="block font-bold break-words group-hover:text-accent"><span className="sr-only">Change the words of </span>{t.label}<Pencil /></span>
                <span className="block text-sm text-muted-foreground">{about(t)}</span>
              </button>
              {place >= 0 && (
                <>
                  <button type="button" className={small} aria-label={`Move ${t.label} up`} disabled={pending || place === 0} onClick={() => send(() => moveTopic({ slug: t.slug, by: -1 }))}><Arrow up /></button>
                  <button type="button" className={small} aria-label={`Move ${t.label} down`} disabled={pending || place === movable.length - 1} onClick={() => send(() => moveTopic({ slug: t.slug, by: 1 }))}><Arrow /></button>
                  <button type="button" className={`${quietButton} pl-2`} aria-label={`Remove ${t.label}`} disabled={pending} onClick={() => ask("remove", t)}>Remove</button>
                </>
              )}
            </li>
          );
        })}
      </ul>

      {adding === null ? (
        <button type="button" className={`${quietButton} mt-2`} onClick={() => { setError(null); setAdding(""); }}>Add a topic</button>
      ) : (
        <form className="py-4" noValidate onSubmit={(event) => { event.preventDefault(); void send(() => addTopic({ label: adding }), () => setAdding(null)); }}>
          <label className={label} htmlFor="new-topic">New topic</label>
          <input id="new-topic" autoFocus className={field} autoComplete="off" maxLength={80} value={adding} onChange={(e) => setAdding(e.target.value)}
            aria-invalid={Boolean(!open && wrong)} aria-describedby="new-topic-error" />
          <FieldError id="new-topic-error">{open ? undefined : wrong}</FieldError>
          <div className="mt-3 flex gap-3">
            <button className={`${primaryButton} ${inRow}`} disabled={pending || !adding.trim()}>Add</button>
            <button type="button" className={`${outlineButton} ${inRow}`} disabled={pending} onClick={() => { setError(null); setAdding(null); }}>Cancel</button>
          </div>
        </form>
      )}
      {!open && failed}

      <button
        type="button" role="switch" aria-checked={ownWords} disabled={pending}
        className="mt-2 flex w-full cursor-pointer items-center gap-5 border-t py-4 text-left" onClick={() => send(() => saveWords({ ownWords: !ownWords }))}
      >
        <span className="min-w-0">
          <strong className="block">Patients can write in their own words</strong>
          <span className="block text-sm text-muted-foreground">
            {ownWords ? "A small box opens under “Something else”. Only their therapist reads it." : "The writing box is gone from booking. Patients only tick topics."}
          </span>
        </span>
        <Switch on={ownWords} />
      </button>

      {removed.length > 0 && (
        <details className="border-t">
          <summary className="flex min-h-14 cursor-pointer items-center font-bold">Removed topics ({removed.length})</summary>
          <ul className="divide-y border-t">
            {removed.map((t) => (
              <li key={t.slug} className="flex min-h-14 flex-wrap items-center gap-x-5">
                <span className="min-w-0 flex-1 break-words text-muted-foreground">{t.label}{t.used && <span className="block text-sm">Earlier bookings still show it</span>}</span>
                <button type="button" className={quietButton} aria-label={`Put back ${t.label}`} disabled={pending} onClick={() => send(() => hideTopic({ slug: t.slug, hidden: false }))}>Put back</button>
                {!t.used && <button type="button" className={quietButton} aria-label={`Delete ${t.label}`} disabled={pending} onClick={() => ask("delete", t)}>Delete</button>}
              </li>
            ))}
          </ul>
        </details>
      )}

      <Dialog open={open?.what === "rename"} onClose={close} title="Change the words" busy={pending}>
        {open && (
          <form noValidate onSubmit={(event) => { event.preventDefault(); void send(() => renameTopic({ slug: open.topic.slug, label: words }), close); }}>
            <label className={label} htmlFor="topic-words">Topic</label>
            <input id="topic-words" className={field} autoComplete="off" maxLength={80} value={words} onChange={(e) => setWords(e.target.value)}
              aria-invalid={Boolean(wrong)} aria-describedby="topic-words-help topic-words-error" />
            <p id="topic-words-help" className="mt-1.5 text-sm text-muted-foreground">Earlier bookings show the new words too. For a different topic, remove this one and add a new one.</p>
            <FieldError id="topic-words-error">{wrong}</FieldError>
            {failed}
            <button className={`${primaryButton} mt-5`} disabled={pending}>{pending ? "Saving…" : "Save"}</button>
          </form>
        )}
      </Dialog>

      <Dialog open={open?.what === "remove"} onClose={close} title="Remove this topic?" busy={pending}>
        {open && (
          <>
            <p>Patients can no longer choose “{open.topic.label}”.{open.topic.used && " Earlier bookings still show it."} You can put it back at any time.</p>
            {failed}
            <div className="mt-5 flex flex-wrap gap-3">
              <button type="button" className={primaryButton} disabled={pending} onClick={() => send(() => hideTopic({ slug: open.topic.slug, hidden: true }), close)}>{pending ? "Removing…" : "Remove"}</button>
              <button type="button" className={outlineButton} disabled={pending} onClick={close}>Keep it</button>
            </div>
          </>
        )}
      </Dialog>

      <Dialog open={open?.what === "delete"} onClose={close} title="Delete this topic?" busy={pending}>
        {open && (
          <>
            <p>“{open.topic.label}” goes for good, also from the therapists who ticked it. No booking uses it.</p>
            {failed}
            <div className="mt-5 flex flex-wrap gap-3">
              <button type="button" className={primaryButton} disabled={pending} onClick={() => send(() => deleteTopic({ slug: open.topic.slug }), close)}>{pending ? "Deleting…" : "Delete"}</button>
              <button type="button" className={outlineButton} disabled={pending} onClick={close}>Keep it</button>
            </div>
          </>
        )}
      </Dialog>
    </Panel>
  );
}
