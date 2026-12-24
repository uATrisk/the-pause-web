"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { ApplicationDraft, OpenApplicationDto } from "@/lib/contracts";
import { saveApplication } from "@/server/actions/applications";
import { ActionError, type Failure } from "../ActionError";
import { Notice } from "../Notice";
import { PageHeading } from "../PageHeading";
import { PhotoField, SessionFields, TextField, TopicsField, useProfile } from "../staff/ProfileFields";
import { narrow, primaryButton, quietButton } from "../styles";
import { useAction } from "../useAction";

/** Which answers are on which step. The names are those of ApplicationDraft. */
const STEPS: { title: string; fields: string[] }[] = [
  { title: "First, you", fields: ["photo", "name", "title"] },
  { title: "Your training", fields: ["qualifications", "registration", "languages"] },
  { title: "How you help", fields: ["topicSlugs", "bio"] },
  { title: "Your sessions", fields: ["sessionMinutes", "feeClinicPaise", "feeOnlinePaise", "email"] },
];

const stepOf = (name: string) => STEPS.findIndex(({ fields }) => fields.includes(name.split(".")[0]));

/** A new therapist's own profile, in four short steps. Each step is saved, so it can be finished another day. */
export function JoinForm({ token, start }: { token: string; start: OpenApplicationDto }) {
  const { pending, run } = useAction();
  const profile = useProfile(start.draft, start.photo && `data:image/jpeg;base64,${start.photo}`);
  const [step, setStep] = useState(0);
  const [wrong, setWrong] = useState<Record<string, string>>({});
  const [error, setError] = useState<Failure | null>(null);
  const [sent, setSent] = useState(start.status === "sent");
  const form = useRef<HTMLFormElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const last = step === STEPS.length - 1;

  useEffect(() => {
    form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [wrong]);

  // A new step starts at its title, for eyes and for screen readers.
  useEffect(() => {
    if (!moved.current) return;
    top.current?.querySelector("h1")?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [step, sent]);

  function open(next: number) {
    moved.current = true;
    setStep(next);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setWrong({});
    const { photo, sessionMinutes, ...rest } = profile.input();
    const draft: ApplicationDraft = {
      ...rest, email: profile.typed.email, sessionMinutes: Number.isNaN(sessionMinutes) ? null : sessionMinutes,
    };
    const result = await run(() => saveApplication({ token, draft, ...(photo === undefined ? {} : { photo }), send: last }));
    if (!result) return;
    if (!result.ok) return result.error.fields ? setWrong(result.error.fields) : setError(result.error);
    if (photo !== undefined) profile.photoSaved();
    if (result.data.sent) {
      moved.current = true;
      return setSent(true);
    }
    // Only what is on the steps so far. The rest has not been asked yet.
    const here = Object.keys(result.data.wrong).map(stepOf).filter((s) => s >= 0 && s <= step);
    if (here.length === 0) return open(step + 1);
    setWrong(result.data.wrong);
    if (!here.includes(step)) open(Math.min(...here));
  }

  if (sent) {
    return (
      <div ref={top}>
        <PageHeading title="Thank you" sketch="flower-open">Your profile is with the clinic. They’ll be in touch.</PageHeading>
        <div className="pb-14" />
      </div>
    );
  }

  const shared = { profile, wrong };
  return (
    <div ref={top}>
      <PageHeading title={STEPS[step].title} sketch="notebook">
        Step {step + 1} of {STEPS.length}
      </PageHeading>
      <div className={`${narrow} pt-4 pb-14`}>
        {start.note && step === 0 && (
          <div className="mb-6"><Notice tone="info"><strong>The clinic asks:</strong> <span className="break-words whitespace-pre-line">{start.note}</span></Notice></div>
        )}
        <form ref={form} onSubmit={save} noValidate>
          <div key={step} className="app-step space-y-5">
            {step === 0 && (
              <>
                <PhotoField profile={profile} error={wrong.photo} />
                <TextField {...shared} name="name" title="Name" help="As patients will see it" />
                <TextField {...shared} name="title" title="Job title" help="Such as Clinical psychologist" />
              </>
            )}
            {step === 1 && (
              <>
                <TextField {...shared} name="qualifications" title="Qualifications" />
                <TextField {...shared} name="registration" title="Registration number (optional)" />
                <TextField {...shared} name="languages" title="Languages you work in" help="With a comma between them" />
              </>
            )}
            {step === 2 && (
              <>
                <TopicsField {...shared} topics={start.topics} />
                <TextField {...shared} name="bio" title="A few lines about you" kind="area" help="Write it the way you’d say it to someone new." />
              </>
            )}
            {step === 3 && (
              <>
                <SessionFields {...shared} />
                <TextField {...shared} name="email" title="Your email" kind="email" help="You’ll log in with it. Patients don’t see it." />
              </>
            )}
          </div>
          <div className="mt-5 empty:hidden">
            <ActionError error={error} wording={{ NOT_FOUND: "This link has stopped working. Ask the clinic for a new one." }} />
          </div>
          <button className={`${primaryButton} mt-6 max-sm:w-full`} disabled={pending}>
            {pending ? "Saving…" : last ? "Send to the clinic" : "Save and continue"}
          </button>
          {step > 0 && (
            <button type="button" className={`${quietButton} max-sm:mt-2 max-sm:w-full max-sm:justify-center sm:ml-5`} disabled={pending} onClick={() => { setWrong({}); open(step - 1); }}>
              Back
            </button>
          )}
          <p className="mt-6 text-muted-foreground">
            {last ? "Nothing goes on the website until the clinic approves it." : "Each step is saved. Open the same link to carry on later."}
          </p>
        </form>
      </div>
    </div>
  );
}
