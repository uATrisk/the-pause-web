"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { setMyMeetingUrl } from "@/server/actions/clinician";
import { setMeetingUrl } from "@/server/actions/coordinator";
import { ActionError, type Failure } from "../ActionError";
import { FieldError, Notice } from "../Notice";
import { field, label, outlineButton, primaryButton } from "../styles";
import { useAction } from "../useAction";
import { markScheduleChanged } from "./RefreshOnReturn";

/** `own` is a therapist adding the link of their own session. */
export function MeetingLink({ booking, own = false }: { booking: { id: string; meetingUrl: string | null; audioOnly: boolean }; own?: boolean }) {
  const router = useRouter();
  const { pending, run } = useAction();
  const [current, setCurrent] = useState(booking.meetingUrl);
  const [url, setUrl] = useState(booking.meetingUrl ?? "");
  const [error, setError] = useState<Failure | null>(null);
  const [saved, setSaved] = useState(false);
  const fieldError = error?.fields?.url;

  async function save(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSaved(false);
    const result = await run(() => (own ? setMyMeetingUrl : setMeetingUrl)({ bookingId: booking.id, url: url.trim() }));
    if (!result) return;
    if (!result.ok) return setError(result.error);
    setSaved(true);
    setCurrent(url.trim());
    // A therapist's page is not loaded again, because every load of the private answers is recorded.
    if (own) markScheduleChanged();
    else router.refresh();
  }

  return (
    <section aria-labelledby="link" className="min-w-0 rounded-2xl border border-line bg-white px-5 pt-4 pb-5">
      <h2 id="link" className="mb-2 text-[1.35rem] leading-tight">Session link</h2>
      <p className="mb-3 text-muted-foreground">
        {current ? "For the patient and the therapist." : "Paste a private link made only for this session."}
        {booking.audioOnly && " The patient chose audio only, so cameras stay off."}
      </p>
      {own && current && <a href={current} target="_blank" rel="noopener noreferrer" className={`${primaryButton} mb-4`}>Open session link</a>}
      <form onSubmit={save} noValidate>
        <label className={label} htmlFor="meeting-url">Link</label>
        <input
          id="meeting-url" type="url" inputMode="url" autoComplete="off" placeholder="https://"
          value={url} onChange={(e) => { setUrl(e.target.value); setSaved(false); }}
          className={field} aria-invalid={Boolean(fieldError)} aria-describedby="meeting-url-error"
        />
        <div aria-live="polite"><FieldError id="meeting-url-error">{fieldError}</FieldError></div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button className={current ? outlineButton : primaryButton} disabled={pending}>
            {pending ? "Saving…" : current ? "Change link" : "Save link"}
          </button>
        </div>
        <div className="mt-3 empty:hidden">
          {saved && !pending && <Notice tone="success">The link is saved.</Notice>}
          {!fieldError && <ActionError error={error} />}
        </div>
      </form>
    </section>
  );
}
