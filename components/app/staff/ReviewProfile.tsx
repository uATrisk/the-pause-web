"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { ActionResult, ProfileEditDto, TherapistDto, TopicDto } from "@/lib/contracts";
import { dayMonth, indiaDate } from "@/lib/dates";
import { formatTime } from "@/lib/format";
import { approveProfile, returnProfile } from "@/server/actions/therapists";
import { ActionError, type Failure } from "../ActionError";
import { Dialog } from "../Dialog";
import { FieldError, Notice } from "../Notice";
import { field, label, outlineButton, primaryButton } from "../styles";
import { useAction } from "../useAction";
import { ProfileChanges } from "./ProfileChanges";

/** A therapist changed their own profile. Nobody else sees it until the admin approves it here. */
export function ReviewProfile({ therapist, edit, topics }: { therapist: TherapistDto; edit: ProfileEditDto | null; topics: TopicDto[] }) {
  const router = useRouter();
  const { pending, run } = useAction();
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState<Failure | null>(null);
  const [message, setMessage] = useState("");

  async function send(work: () => Promise<ActionResult<unknown>>, done: string) {
    setError(null);
    const result = await run(work);
    if (!result) return;
    if (!result.ok) return setError(result.error);
    setAsking(false);
    setMessage(done);
    router.refresh();
  }

  if (!edit) return message ? <Notice tone="success">{message}</Notice> : null;
  const seen = edit.sentAt;
  return (
    <section aria-labelledby="review" className="overflow-hidden rounded-2xl border border-[#e3cd83] bg-white">
      <div className="app-yellow px-5 py-3">
        <h2 id="review" className="text-[1.35rem] leading-tight">Changes to approve</h2>
        <p>Sent on {dayMonth(indiaDate(edit.sentAt))}, {formatTime(edit.sentAt)}. The website shows the old profile until you approve.</p>
      </div>
      <ProfileChanges therapist={therapist} edit={edit} topics={topics} />
      <div className="space-y-4 px-5 py-4">
        {!asking && <ActionError error={error} />}
        <div className="flex flex-wrap gap-3">
          <button type="button" className={primaryButton} disabled={pending} onClick={() => send(() => approveProfile({ id: edit.id, seen }), "Approved. The new profile is on the website where this therapist is shown.")}>
            {pending && !asking ? "Saving…" : "Approve"}
          </button>
          <button type="button" className={outlineButton} disabled={pending} onClick={() => { setError(null); setAsking(true); }}>Send back with a note</button>
        </div>
      </div>
      <Dialog open={asking} onClose={() => setAsking(false)} title="Send back with a note" busy={pending}>
        <form noValidate onSubmit={(event: FormEvent) => { event.preventDefault(); void send(() => returnProfile({ id: edit.id, seen, note }), "Sent back. They see your note on their profile page."); }}>
          <label className={label} htmlFor="review-note">What should {therapist.name} change?</label>
          <textarea id="review-note" rows={4} maxLength={500} className={field} value={note} onChange={(e) => setNote(e.target.value)} aria-invalid={Boolean(error?.fields?.note)} aria-describedby="review-note-error" />
          <FieldError id="review-note-error">{error?.fields?.note}</FieldError>
          <div className="mt-4 empty:hidden"><ActionError error={error?.fields ? null : error} /></div>
          <button className={`${primaryButton} mt-4`} disabled={pending}>{pending ? "Sending…" : "Send back"}</button>
        </form>
      </Dialog>
    </section>
  );
}
