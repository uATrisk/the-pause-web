"use client";

import { useState, type FormEvent } from "react";
import { formatTime } from "@/lib/format";
import { JOIN_EARLY_MINUTES } from "@/lib/policy";
import { joinSession } from "@/server/actions/patient";
import { ActionError, type Failure } from "../ActionError";
import { Check } from "../booking/Check";
import { CallClinic } from "../CallClinic";
import { FieldError } from "../Notice";
import { field, label, primaryButton, textLink } from "../styles";
import { useAction } from "../useAction";
import { useNow } from "../useNow";

export function JoinSession({ bookingId, startsAt, endsAt, now }: { bookingId: string; startsAt: string; endsAt: string; now: string }) {
  const time = useNow(now);
  const opensAt = Date.parse(startsAt) - JOIN_EARLY_MINUTES * 60_000;
  const { pending, run } = useAction();
  const [city, setCity] = useState("");
  const [inIndia, setInIndia] = useState(false);
  const [error, setError] = useState<Failure | null>(null);
  const [url, setUrl] = useState<string | null>(null);

  async function join(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const result = await run(() => joinSession({ bookingId, city, isInIndia: inIndia }));
    if (!result) return;
    if (!result.ok) return setError(result.error);
    setUrl(result.data.url);
    window.location.assign(result.data.url);
  }

  const panel = "rounded-2xl bg-[#e8f1f9] p-6";
  if (time >= Date.parse(endsAt)) return null;
  if (time < opensAt) {
    return (
      <section aria-labelledby="join" className={panel}>
        <h2 id="join" className="text-2xl">Join online</h2>
        <p className="mt-1">You can join here from {formatTime(new Date(opensAt).toISOString())}. Find a quiet, private place.</p>
      </section>
    );
  }
  return (
    <section aria-labelledby="join" className={panel}>
      <h2 id="join" className="mb-4 text-2xl">Join online</h2>
      {url ? (
        <p role="status">Opening your session. <a className={textLink} href={url} rel="noreferrer">Open it here</a> if nothing happens.</p>
      ) : (
        <form onSubmit={join} noValidate>
          <label className={label} htmlFor="join-city">Which city are you in today?</label>
          <input id="join-city" autoComplete="address-level2" maxLength={80} className={field} value={city} onChange={(e) => setCity(e.target.value)}
            aria-invalid={Boolean(error?.fields?.city)} aria-describedby="join-city-error" />
          <FieldError id="join-city-error">{error?.fields?.city}</FieldError>
          <div className="mt-3">
            <Check id="join-india" checked={inIndia} onChange={setInIndia} error={error?.fields?.isInIndia}>I am in India right now.</Check>
          </div>
          <div className="my-4 empty:hidden">
            {!error?.fields && (
              <ActionError error={error} wording={{ LINK_NOT_READY: "Your therapist’s link is not ready yet. Please wait a minute and try again, or call the clinic." }} />
            )}
          </div>
          <button className={primaryButton} disabled={pending}>{pending ? "Opening…" : "Join session"}</button>
          <p className="mt-4 text-sm"><CallClinic before="Trouble joining? Call us on" /></p>
        </form>
      )}
    </section>
  );
}
