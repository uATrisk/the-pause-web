"use client";

import { useState } from "react";
import type { ActionResult, BookingStatus } from "@/lib/contracts";
import { formatDateTime } from "@/lib/format";
import { ActionError, type Failure } from "../ActionError";
import { Notice } from "../Notice";
import { outlineButton, primaryButton } from "../styles";
import { useAction } from "../useAction";
import { useNow } from "../useNow";
import { STATUS } from "../words";

type Result = "completed" | "no_show";

/** "Completed" or "Did not attend". Used by the coordinator and the therapist. */
export function Outcome({ bookingId, status, startsAt, now, record, onSaved }: {
  bookingId: string;
  status: BookingStatus;
  startsAt: string;
  now: string;
  record: (input: { bookingId: string; outcome: Result }) => Promise<ActionResult<{ status: Result }>>;
  onSaved: () => void;
}) {
  const { pending, run } = useAction();
  const started = useNow(now) >= Date.parse(startsAt);
  const [saved, setSaved] = useState<Result | null>(null);
  const [error, setError] = useState<Failure | null>(null);
  const current = saved ?? status;

  async function save(outcome: Result) {
    setError(null);
    const result = await run(() => record({ bookingId, outcome }));
    if (!result) return;
    if (!result.ok) return setError(result.error);
    setSaved(outcome);
    onSaved();
  }

  if (!["confirmed", "completed", "no_show"].includes(current)) return null;
  return (
    <section aria-labelledby="outcome">
      <h2 id="outcome" className="mb-2 text-2xl">What happened?</h2>
      {!started ? (
        <p className="text-muted-foreground">You can record this after the session starts, on {formatDateTime(startsAt)}.</p>
      ) : (
        <>
          {current !== "confirmed" && !saved && <p className="mb-3">Recorded as <strong>{STATUS[current]}</strong>. You can correct it here.</p>}
          <div className="flex flex-wrap gap-3">
            {(["completed", "no_show"] as const).map((outcome) => (
              <button
                key={outcome}
                type="button"
                aria-pressed={current === outcome}
                disabled={pending || current === outcome}
                className={current === "confirmed" && outcome === "completed" ? primaryButton : outlineButton}
                onClick={() => save(outcome)}
              >
                {STATUS[outcome]}
              </button>
            ))}
          </div>
        </>
      )}
      <div className="mt-3 empty:hidden">
        {pending && <p role="status">Saving…</p>}
        {saved && !pending && !error && <Notice tone="success">Saved as {STATUS[saved]}.</Notice>}
        <ActionError error={error} wording={{ WRONG_STATE: "This cannot be recorded. The session has not started yet, or the booking has changed." }} />
      </div>
    </section>
  );
}
