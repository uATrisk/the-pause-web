"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { ApplicationDraft, OpenApplicationDto } from "@/lib/contracts";
import { saveApplication } from "@/server/actions/applications";
import { ActionError, type Failure } from "../ActionError";
import { BackButton } from "../BackLink";
import { Notice } from "../Notice";
import { PageHeading } from "../PageHeading";
import { StepLine } from "../StepLine";
import { useStepHistory } from "../booking/useStepHistory";
import { LanguagesField, PhotoField, SessionFields, TextField, TopicsField, useProfile } from "../staff/ProfileFields";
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
  // Another day, the form opens at the first answer that is still missing. What the clinic asks for can be on any step.
  const [first] = useState(() => {
    if (start.note || start.missing.length === 0) return 0;
    return Math.max(0, Math.min(...start.missing.map(stepOf)));
  });
  const [step, setStep] = useState(first);
  const [wrong, setWrong] = useState<Record<string, string>>({});
  const [error, setError] = useState<Failure | null>(null);
  const [sent, setSent] = useState(start.status === "sent");
  const form = useRef<HTMLFormElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  /** What the clinic has already, so nothing is sent twice. */
  const kept = useRef("");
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

  // The phone's own Back button goes one step back. What is written stays.
  useStepHistory(sent ? 0 : Math.max(0, step - first), pending, back);

  function answers() {
    const { photo, sessionMinutes, ...rest } = profile.input();
    const draft: ApplicationDraft = {
      ...rest, email: profile.typed.email, sessionMinutes: Number.isNaN(sessionMinutes) ? null : sessionMinutes,
    };
    return { token, draft, ...(photo === undefined ? {} : { photo }) };
  }

  // Someone who looks something up in another app may come back to a page that the phone has closed.
  const keep = useRef(() => {});
  useEffect(() => {
    keep.current = () => {
      const now = answers();
      const written = JSON.stringify(now);
      if (sent || pending || written === kept.current) return;
      kept.current = written;
      saveApplication({ ...now, send: false }).catch(() => { kept.current = ""; });
    };
  });
  useEffect(() => {
    kept.current = JSON.stringify(answers());
    const hidden = () => { if (document.visibilityState === "hidden") keep.current(); };
    document.addEventListener("visibilitychange", hidden);
    return () => document.removeEventListener("visibilitychange", hidden);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only what the form started with
  }, []);

  function open(next: number) {
    moved.current = true;
    setStep(next);
  }

  function back() {
    setWrong({});
    open(step - 1);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setWrong({});
    const now = answers();
    const result = await run(() => saveApplication({ ...now, send: last }));
    if (!result) return;
    if (!result.ok) return result.error.fields ? setWrong(result.error.fields) : setError(result.error);
    if (now.photo !== undefined) profile.photoSaved();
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
        <PageHeading title="Thank you" sketch="flower-open">Your profile is with the clinic. Once it’s approved, this same link takes you to your login.</PageHeading>
        <div className="pb-14" />
      </div>
    );
  }

  const shared = { profile, wrong };
  return (
    <div ref={top}>
      <PageHeading title={STEPS[step].title} sketch="notebook" back={step > 0 && <BackButton disabled={pending} onClick={back} />}>
        <p className="text-base">Step {step + 1} of {STEPS.length}</p>
        <StepLine part={(step + 1) / STEPS.length} />
      </PageHeading>
      <div className={`${narrow} sm:pt-4 pb-14`}>
        {start.note && (
          <div className="mb-6"><Notice tone="info"><strong>The clinic asks:</strong> <span className="break-words whitespace-pre-line">{start.note}</span></Notice></div>
        )}
        <form ref={form} onSubmit={save} noValidate>
          <div key={step} className="app-step space-y-5">
            {step === 0 && (
              <>
                <PhotoField profile={profile} error={wrong.photo} />
                <TextField {...shared} name="name" title="Name" fill="name" help="As patients will see it" />
                <TextField {...shared} name="title" title="Job title" help="Such as Clinical psychologist" />
              </>
            )}
            {step === 1 && (
              <>
                <TextField {...shared} name="qualifications" title="Qualifications" help="Your degrees, such as MA Clinical Psychology" />
                <TextField {...shared} name="registration" title="Registration number (optional)" />
                <LanguagesField {...shared} title="Languages you work in" />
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
                <TextField {...shared} name="email" title="Your email" kind="email" fill="email" help="You’ll log in with it. Patients don’t see it." />
              </>
            )}
          </div>
          <div className="mt-5 empty:hidden">
            <ActionError error={error} wording={{ NOT_FOUND: "This link has stopped working. Ask the clinic for a new one." }} />
          </div>
          <button className={`${primaryButton} mt-6`} disabled={pending}>
            {pending ? "Saving…" : last ? "Send to the clinic" : "Save and continue"}
          </button>
          {step > 0 && (
            <button type="button" className={`${quietButton} ml-5 max-sm:hidden`} disabled={pending} onClick={back}>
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
