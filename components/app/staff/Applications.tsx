"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ApplicationRowDto } from "@/lib/contracts";
import { dayMonth } from "@/lib/dates";
import { closeApplication } from "@/server/actions/applications";
import { ActionError, type Failure } from "../ActionError";
import { Dialog } from "../Dialog";
import { PendingLink } from "../PendingLink";
import { inRow, outlineButton, primaryButton, quietButton } from "../styles";
import { useAction } from "../useAction";
import { ShareLink } from "./ShareLink";

const STATE = { invited: "Not started yet", started: "Being filled in", returned: "Asked for a change", expired: "The link has ended" };

/** New therapists who are not in the list yet: forms to check first, then links that are still out. */
export function Applications({ rows }: { rows: ApplicationRowDto[] }) {
  const router = useRouter();
  const { pending, run } = useAction();
  const [sharing, setSharing] = useState<ApplicationRowDto | null>(null);
  const [cancelling, setCancelling] = useState<ApplicationRowDto | null>(null);
  const [error, setError] = useState<Failure | null>(null);
  const ready = rows.filter((r) => r.state === "sent");
  const out = rows.filter((r) => r.state !== "sent");

  async function cancel() {
    setError(null);
    const result = await run(() => closeApplication({ id: cancelling!.id }));
    if (!result) return;
    if (!result.ok) return setError(result.error);
    setCancelling(null);
    router.refresh();
  }

  return (
    <>
      {ready.length > 0 && (
        <section aria-labelledby="to-check" className="mb-7 app-yellow rounded-3xl px-5 py-4">
          <h2 id="to-check" className="text-xl">Ready for you to check</h2>
          <ul className="mt-1 divide-y divide-[#152c5033]">
            {ready.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-4 py-2.5">
                <strong className="min-w-0 break-words">{r.name}</strong>
                <PendingLink href={`/coordinator/therapists/forms/${r.id}`} aria-label={`Check ${r.name}’s form`} className={`${primaryButton} ${inRow} relative shrink-0`}>Check</PendingLink>
              </li>
            ))}
          </ul>
        </section>
      )}
      {out.length > 0 && (
        <section aria-labelledby="invited" className="mb-7">
          <h2 id="invited" className="mb-2.5 text-xl">Invited</h2>
          <ul className="divide-y rounded-2xl border border-[#7d8fa0] bg-white">
            {out.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-x-6 gap-y-0.5 px-4 py-2.5 sm:px-5">
                <div className="min-w-0 max-sm:w-full sm:flex-1">
                  <strong className="break-words">{r.name}</strong>
                  <span className="block text-muted-foreground">{STATE[r.state as keyof typeof STATE]}{r.state !== "expired" && `, until ${dayMonth(r.until)}`}</span>
                </div>
                {r.state !== "expired" && <button type="button" aria-label={`Send ${r.name}’s link`} className={quietButton} onClick={() => setSharing(r)}>Send link</button>}
                <button type="button" aria-label={`Remove ${r.name}’s invitation`} className={quietButton} onClick={() => { setError(null); setCancelling(r); }}>Remove</button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Dialog open={sharing !== null} onClose={() => setSharing(null)} title="Send the link">
        {sharing && <ShareLink link={sharing.link} name={sharing.name} />}
      </Dialog>
      <Dialog open={cancelling !== null} onClose={() => setCancelling(null)} title="Remove this invitation?" busy={pending}>
        <p>The link stops working, and anything {cancelling?.name} has written is deleted.</p>
        <div className="mt-4 empty:hidden"><ActionError error={error} /></div>
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" className={primaryButton} disabled={pending} onClick={cancel}>{pending ? "Removing…" : "Remove"}</button>
          <button type="button" className={outlineButton} disabled={pending} onClick={() => setCancelling(null)}>Cancel</button>
        </div>
      </Dialog>
    </>
  );
}
