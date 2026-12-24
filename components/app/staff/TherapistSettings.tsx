"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import type { ActionResult, StaffTherapistDto } from "@/lib/contracts";
import { addDays } from "@/lib/dates";
import { formatFee } from "@/lib/format";
import { removeTherapistLogin, setTestTherapist, setTherapistLogin, showTherapist } from "@/server/actions/therapists";
import { ActionError, type Failure } from "../ActionError";
import { Dialog } from "../Dialog";
import { FieldError, Notice } from "../Notice";
import { PendingLink } from "../PendingLink";
import { field, label, outlineButton, primaryButton, quietButton, tapLink } from "../styles";
import { useAction } from "../useAction";
import { AddTimes } from "./AddTimes";
import { NextSteps } from "./NextSteps";

type Open = "show" | "hide" | "test" | "real" | "times" | "login" | "remove";

const row = "relative flex h-full min-h-14 w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left sm:px-5 transition-colors duration-200 hover:bg-[#f3f8fc]";

function Chevron() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m9.5 5.5 6 6.5-6 6.5" />
    </svg>
  );
}

function Switch({ on }: { on: boolean }) {
  return (
    <span aria-hidden="true" className={`ml-auto flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 ${on ? "bg-primary" : "bg-[#7d8fa0]"}`}>
      <span className={`size-6 rounded-full bg-white transition-transform duration-200 ${on ? "translate-x-5" : ""}`} />
    </span>
  );
}

function Value({ children }: { children: ReactNode }) {
  return <span className="ml-auto min-w-0 truncate text-muted-foreground">{children}</span>;
}

/** What is still missing, then the things an admin sets for a therapist. Each opens where it is changed. */
export function TherapistSettings({ therapist, myEmail, codesReachEveryone, testsStepAside, siteIsPublic, realShown, onlineEnabled, today, loginPage }: {
  therapist: StaffTherapistDto;
  myEmail: string;
  /** false while the clinic has no domain for its emails. */
  codesReachEveryone: boolean;
  /** Other test profiles are on the website, until a real therapist is. */
  testsStepAside: boolean;
  /** Search engines may show the site. Then no test profile is ever on it. */
  siteIsPublic: boolean;
  /** Another therapist who is real is on the website. */
  realShown: boolean;
  onlineEnabled: boolean;
  today: string;
  loginPage: string;
}) {
  const router = useRouter();
  const { pending, run } = useAction();
  const [open, setOpen] = useState<Open | null>(null);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<Failure | null>(null);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const { id, slug, name, isDemo, published, bookable, hasTimes, loginEmail, upcomingSessions, feeClinicPaise, feeOnlinePaise } = therapist;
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
  // A test profile that steps aside for a real one has nothing left to do.
  const unfinished = (bookable || !published) && !(published && hasTimes && loginEmail);
  const canAsk = loginEmail !== null && loginEmail !== myEmail && codesReachEveryone;
  const asking = `Hello ${name}, your profile on The Pause is ready. Please log in with ${loginEmail} and add the times you’re free: ${loginPage}`;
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
      {unfinished && (
        <NextSteps
          therapist={therapist} onShow={() => ask("show")} onTimes={() => ask("times")} onLogin={() => ask("login")}
          askLink={canAsk ? `https://wa.me/?text=${encodeURIComponent(asking)}` : null}
        />
      )}
      <ul className="grid gap-px overflow-hidden rounded-2xl border border-[#7d8fa0] bg-border md:grid-cols-2 [&>li]:bg-white">
        <li>
          <button type="button" role="switch" aria-checked={published} aria-label="On the website" className={row} onClick={() => ask(published ? "hide" : "show")}>
            <span className="font-bold">On the website</span>
            <Switch on={published} />
          </button>
        </li>
        <li>
          <button type="button" role="switch" aria-checked={isDemo} aria-label="Test profile" className={row} onClick={() => ask(isDemo ? "real" : "test")}>
            <span className="font-bold">Test profile</span>
            <Switch on={isDemo} />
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
      {published && !bookable && (
        <p className="text-sm text-muted-foreground sm:px-1">
          {siteIsPublic ? "Hidden, because the website is open to everyone now." : "Hidden while a real therapist is on the website."}
        </p>
      )}
      {bookable && <div className="app-rows sm:pt-3"><a className={`${tapLink} sm:px-1`} href={`/team#${slug}`}>See it as a patient</a></div>}
      {message && <Notice tone="success">{message}</Notice>}

      <Dialog open={open === "show"} onClose={close} title="Put on the website?" busy={pending}>
        <p>
          {isDemo && siteIsPublic ? `${name} stays hidden until you make this a real profile.`
            : isDemo && realShown ? `${name} stays hidden while a real therapist is on the website.`
            : isDemo ? `Everyone can then see and book ${name}, marked as a test.`
            : `Patients can then see and book ${name}.${testsStepAside ? " The test profiles will be hidden." : ""}`}
        </p>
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

      <Dialog open={open === "real"} onClose={close} title="Is this a real therapist?" busy={pending}>
        <p>
          {published
            ? `Patients will see ${name} as a real therapist, and the fees on Services and Fees.${testsStepAside ? " The test profiles will be hidden." : ""}`
            : `${name} stays hidden until you put them on the website.`}
        </p>
        <p className="mt-3">Check first that the name, qualifications and fees are true.</p>
        {buttons(
          <button type="button" className={primaryButton} disabled={pending} onClick={() => save(() => setTestTherapist({ id, isDemo: false }), "Now a real profile.")}>
            {pending ? "Saving…" : "Yes, a real therapist"}
          </button>
        )}
      </Dialog>

      <Dialog open={open === "test"} onClose={close} title="Make this a test profile?" busy={pending}>
        <p>
          {!published ? "It stays hidden until you put it on the website."
            : siteIsPublic || realShown ? `${name} comes off the website.`
            : `${name} stays on the website, marked as a test. The fees come off Services and Fees.`}
        </p>
        {buttons(
          <button type="button" className={primaryButton} disabled={pending} onClick={() => save(() => setTestTherapist({ id, isDemo: true }), "Now a test profile.")}>
            {pending ? "Saving…" : "Make it a test"}
          </button>
        )}
      </Dialog>

      <Dialog open={open === "times"} onClose={close} title="Add times" busy={saving}>
        <AddTimes
          therapists={[therapist]} own={false} onlineEnabled={onlineEnabled} first={{ therapistId: id, date: addDays(today, 1) }} today={today} setBusy={setSaving}
          onDone={(text, date) => {
            close();
            setMessage(text);
            // The week where the new times are.
            router.replace(`/coordinator/therapists/${id}?week=${date}`, { scroll: false });
            router.refresh();
          }}
        />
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
