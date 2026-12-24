"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import type { ActionResult, StaffTherapistDto } from "@/lib/contracts";
import { formatFee } from "@/lib/format";
import { removeTherapistLogin, setTherapistLogin, showTherapist } from "@/server/actions/therapists";
import { ActionError, type Failure } from "../ActionError";
import { Dialog } from "../Dialog";
import { FieldError, Notice } from "../Notice";
import { PendingLink } from "../PendingLink";
import { field, label, outlineButton, primaryButton, quietButton } from "../styles";
import { useAction } from "../useAction";

type Open = "show" | "hide" | "login" | "remove";

const row = "relative flex h-full min-h-14 w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left sm:px-5 transition-colors duration-200 hover:bg-[#f3f8fc]";

function Chevron() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m9.5 5.5 6 6.5-6 6.5" />
    </svg>
  );
}

function Value({ children }: { children: ReactNode }) {
  return <span className="ml-auto min-w-0 truncate text-muted-foreground">{children}</span>;
}

/** The three things an admin sets for a therapist. Each opens where it is changed. */
export function TherapistSettings({ therapist, myEmail, codesReachEveryone, testsStepAside }: {
  therapist: StaffTherapistDto;
  myEmail: string;
  /** false while the clinic has no domain for its emails. */
  codesReachEveryone: boolean;
  /** Showing this one takes the test profiles off the website. */
  testsStepAside: boolean;
}) {
  const router = useRouter();
  const { pending, run } = useAction();
  const [open, setOpen] = useState<Open | null>(null);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<Failure | null>(null);
  const [message, setMessage] = useState("");
  const { id, name, published, bookable, loginEmail, upcomingSessions, feeClinicPaise, feeOnlinePaise } = therapist;
  const fees = [...new Set([feeClinicPaise, feeOnlinePaise])].filter((fee) => fee !== null).map(formatFee).join(" / ");

  function ask(what: Open) {
    setError(null);
    setMessage("");
    setEmail(loginEmail ?? "");
    setOpen(what);
  }

  async function save(work: () => Promise<ActionResult<unknown>>, done: string) {
    setError(null);
    const result = await run(work);
    if (!result) return;
    if (!result.ok) return setError(result.error);
    setOpen(null);
    setMessage(done);
    router.refresh();
  }

  const close = () => setOpen(null);
  const buttons = (main: ReactNode, keep = "Cancel") => (
    <>
      <div className="mt-4 empty:hidden"><ActionError error={error?.fields ? null : error} /></div>
      <div className="mt-5 flex flex-wrap gap-3">
        {main}
        <button type="button" className={outlineButton} disabled={pending} onClick={close}>{keep}</button>
      </div>
    </>
  );

  return (
    <div className="min-w-0 space-y-3">
      <ul className="grid divide-y overflow-hidden rounded-2xl border border-[#7d8fa0] bg-white md:grid-cols-3 md:divide-x md:divide-y-0">
        <li>
          <button type="button" role="switch" aria-checked={published} aria-label="On the website" className={row} onClick={() => ask(published ? "hide" : "show")}>
            <span className="font-bold">On the website</span>
            <span aria-hidden="true" className={`ml-auto flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 ${published ? "bg-primary" : "bg-[#7d8fa0]"}`}>
              <span className={`size-6 rounded-full bg-white transition-transform duration-200 ${published ? "translate-x-5" : ""}`} />
            </span>
          </button>
        </li>
        <li>
          <button type="button" className={row} onClick={() => ask("login")}>
            <span className="font-bold">Login</span> <Value>{loginEmail ?? "None yet"}</Value> <Chevron />
          </button>
        </li>
        <li>
          <PendingLink href={`/coordinator/therapists/${id}/edit`} className={row}>
            <span className="shrink-0 font-bold">Profile and fees</span> <Value>{fees}</Value> <Chevron />
          </PendingLink>
        </li>
      </ul>
      {published && !bookable && <p className="px-1 text-sm text-muted-foreground">Hidden while a real therapist is on the website.</p>}
      {message && <Notice tone="success">{message}</Notice>}

      <Dialog open={open === "show"} onClose={close} title="Put on the website?" busy={pending}>
        <p>Patients can then see and book {name}.{testsStepAside && " The test profiles will be hidden."}</p>
        {buttons(
          <button type="button" className={primaryButton} disabled={pending} onClick={() => save(() => showTherapist({ id, shown: true }), "Saved.")}>
            {pending ? "Saving…" : "Put on the website"}
          </button>
        )}
      </Dialog>

      <Dialog open={open === "hide"} onClose={close} title="Take off the website?" busy={pending}>
        <p>
          Nobody new can book {name}.
          {upcomingSessions > 0 && ` ${upcomingSessions === 1 ? "1 booked session stays" : `${upcomingSessions} booked sessions stay`} until you move or cancel ${upcomingSessions === 1 ? "it" : "them"}.`}
        </p>
        {buttons(
          <button type="button" className={primaryButton} disabled={pending} onClick={() => save(() => showTherapist({ id, shown: false }), "Saved.")}>
            {pending ? "Saving…" : "Take off the website"}
          </button>
        )}
      </Dialog>

      <Dialog open={open === "login"} onClose={close} title="Login" busy={pending}>
        <form
          noValidate
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            if (loginEmail && email.trim().toLowerCase() === loginEmail) return close();
            void save(() => setTherapistLogin({ id, email }), "Login saved.");
          }}
        >
          <p className="mb-4">This email opens {name}’s sessions and their patients’ private answers.</p>
          <label className={label} htmlFor="login-email">Email</label>
          <input
            id="login-email" type="email" inputMode="email" autoComplete="off" className={field} value={email} onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(error?.fields?.email)} aria-describedby="login-email-error"
          />
          <div aria-live="polite"><FieldError id="login-email-error">{error?.fields?.email}</FieldError></div>
          <div className="mt-1 flex flex-wrap gap-x-6">
            {loginEmail !== myEmail && <button type="button" className={quietButton} onClick={() => setEmail(myEmail)}>Use my email</button>}
            {loginEmail && <button type="button" className={quietButton} onClick={() => ask("remove")}>Remove login</button>}
          </div>
          {!codesReachEveryone && (
            <div className="mt-3"><Notice tone="info">For now, login codes only reach the owner of the clinic’s email account.</Notice></div>
          )}
          {buttons(<button className={primaryButton} disabled={pending}>{pending ? "Saving…" : "Save login"}</button>)}
        </form>
      </Dialog>

      <Dialog open={open === "remove"} onClose={close} title="Remove this login?" busy={pending}>
        <p><span className="break-all">{loginEmail}</span> can then no longer open {name}’s sessions.</p>
        {buttons(
          <button type="button" className={primaryButton} disabled={pending} onClick={() => save(() => removeTherapistLogin({ id }), "Login removed.")}>
            {pending ? "Removing…" : "Remove login"}
          </button>
        )}
      </Dialog>
    </div>
  );
}
