"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { CoordinatorBookingDto } from "@/lib/contracts";
import { setMeetingUrl } from "@/server/actions/coordinator";
import { ActionError, type Failure } from "../ActionError";
import { FieldError, Notice } from "../Notice";
import { field, label, outlineButton, primaryButton } from "../styles";
import { useAction } from "../useAction";

export function MeetingLink({ booking }: { booking: CoordinatorBookingDto }) {
  const router = useRouter();
  const { pending, run } = useAction();
  const [url, setUrl] = useState(booking.meetingUrl ?? "");
  const [error, setError] = useState<Failure | null>(null);
  const [saved, setSaved] = useState(false);
  const fieldError = error?.fields?.url;

  async function save(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSaved(false);
    const result = await run(() => setMeetingUrl({ bookingId: booking.id, url: url.trim() }));
    if (!result) return;
    if (!result.ok) return setError(result.error);
    setSaved(true);
    router.refresh();
  }

  return (
    <section aria-labelledby="link">
      <h2 id="link" className="mb-2 text-2xl">Session link</h2>
      <p className="mb-3 text-muted-foreground">
        {booking.meetingUrl
          ? "The patient and the therapist can use this link."
          : "Not added yet. Make a new private link for this session only, then paste it here."}
      </p>
      <form onSubmit={save} noValidate>
        <label className={label} htmlFor="meeting-url">Link</label>
        <input
          id="meeting-url" type="url" inputMode="url" autoComplete="off" placeholder="https://"
          value={url} onChange={(e) => { setUrl(e.target.value); setSaved(false); }}
          className={field} aria-invalid={Boolean(fieldError)} aria-describedby="meeting-url-error"
        />
        <div aria-live="polite"><FieldError id="meeting-url-error">{fieldError}</FieldError></div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button className={booking.meetingUrl ? outlineButton : primaryButton} disabled={pending}>
            {pending ? "Saving…" : booking.meetingUrl ? "Change link" : "Save link"}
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
