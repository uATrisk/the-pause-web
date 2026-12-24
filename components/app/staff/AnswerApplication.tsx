"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { ActionResult } from "@/lib/contracts";
import { closeApplication, returnApplication } from "@/server/actions/applications";
import { ActionError, type Failure } from "../ActionError";
import { Dialog } from "../Dialog";
import { FieldError } from "../Notice";
import { field, label, outlineButton, primaryButton, quietButton } from "../styles";
import { useAction } from "../useAction";
import { ShareLink } from "./ShareLink";

const LIST = "/coordinator/therapists";

/** The two other answers to a new therapist's form, beside approving it. */
export function AnswerApplication({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const { pending, run } = useAction();
  const [open, setOpen] = useState<"change" | "decline" | null>(null);
  const [note, setNote] = useState("");
  const [link, setLink] = useState<string | null>(null);
  const [error, setError] = useState<Failure | null>(null);

  function close() {
    setOpen(null);
    if (link) router.push(LIST);
  }

  async function send<T>(work: () => Promise<ActionResult<T>>, done: (data: T) => void) {
    setError(null);
    const result = await run(work);
    if (!result) return;
    if (result.ok) done(result.data);
    else setError(result.error);
  }

  const ask = (what: "change" | "decline") => { setError(null); setOpen(what); };
  return (
    <div className="mt-8 flex flex-wrap gap-x-7 border-t border-[#7d8fa0] pt-3">
      <button type="button" className={quietButton} onClick={() => ask("change")}>Ask for a change</button>
      <button type="button" className={quietButton} onClick={() => ask("decline")}>Decline</button>

      <Dialog open={open === "change"} onClose={close} title={link ? "Send the link again" : "Ask for a change"} busy={pending}>
        {link ? <ShareLink link={link} name={name} /> : (
          <form noValidate onSubmit={(event: FormEvent) => { event.preventDefault(); void send(() => returnApplication({ id, note }), (data) => setLink(data.link)); }}>
            <label className={label} htmlFor="note">What should {name} change?</label>
            <textarea id="note" rows={4} maxLength={500} className={field} value={note} onChange={(e) => setNote(e.target.value)}
              aria-invalid={Boolean(error?.fields?.note)} aria-describedby="note-help note-error" />
            <p id="note-help" className="mt-1.5 text-muted-foreground">They see this at the top of their form. Changes you made here are not kept.</p>
            <div aria-live="polite"><FieldError id="note-error">{error?.fields?.note}</FieldError></div>
            <div className="mt-4 empty:hidden"><ActionError error={error?.fields ? null : error} /></div>
            <button className={`${primaryButton} mt-5`} disabled={pending}>{pending ? "Saving…" : "Open the form again"}</button>
          </form>
        )}
      </Dialog>
      <Dialog open={open === "decline"} onClose={close} title={`Decline ${name}?`} busy={pending}>
        <p>Their form is deleted and the link stops working. Nobody is told, so let them know yourself.</p>
        <div className="mt-4 empty:hidden"><ActionError error={error} /></div>
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" className={primaryButton} disabled={pending} onClick={() => send(() => closeApplication({ id }), () => router.push(LIST))}>{pending ? "Declining…" : "Decline"}</button>
          <button type="button" className={outlineButton} disabled={pending} onClick={close}>Cancel</button>
        </div>
      </Dialog>
    </div>
  );
}
