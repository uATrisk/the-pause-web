"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { INVITE_DAYS } from "@/lib/policy";
import { inviteTherapist } from "@/server/actions/applications";
import { ActionError, type Failure } from "../ActionError";
import { Dialog } from "../Dialog";
import { FieldError } from "../Notice";
import { field, inRow, label, primaryButton } from "../styles";
import { useAction } from "../useAction";
import { ShareLink } from "./ShareLink";

/** Makes a private link to the profile form, for the admin to send. */
export function InviteTherapist() {
  const router = useRouter();
  const { pending, run } = useAction();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [link, setLink] = useState<string | null>(null);
  const [error, setError] = useState<Failure | null>(null);

  function start() {
    setName("");
    setLink(null);
    setError(null);
    setOpen(true);
  }

  async function make(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const result = await run(() => inviteTherapist({ name }));
    if (!result) return;
    if (!result.ok) return setError(result.error);
    setLink(result.data.link);
    router.refresh();
  }

  return (
    <>
      <button type="button" className={`${primaryButton} ${inRow} max-sm:flex-1 max-sm:px-3!`} onClick={start}>Invite a therapist</button>
      <Dialog open={open} onClose={() => setOpen(false)} title={link ? "The link is ready" : "Invite a therapist"} busy={pending}>
        {link ? <ShareLink link={link} name={name.trim()} /> : (
          <form onSubmit={make} noValidate>
            <p className="mb-4">They fill in their own profile from a private link. You check it before anyone sees it.</p>
            <label className={label} htmlFor="invite-name">Therapist’s name</label>
            <input
              id="invite-name" className={field} value={name} autoComplete="off" maxLength={80} onChange={(e) => setName(e.target.value)}
              aria-invalid={Boolean(error?.fields?.name)} aria-describedby="invite-name-error"
            />
            <div aria-live="polite"><FieldError id="invite-name-error">{error?.fields?.name}</FieldError></div>
            <div className="mt-4 empty:hidden"><ActionError error={error?.fields ? null : error} /></div>
            <button className={`${primaryButton} mt-5`} disabled={pending}>{pending ? "Making the link…" : "Make the link"}</button>
            <p className="mt-3 text-sm text-muted-foreground">It works for {INVITE_DAYS} days.</p>
          </form>
        )}
      </Dialog>
    </>
  );
}
