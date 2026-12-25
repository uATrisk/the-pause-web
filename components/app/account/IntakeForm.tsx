"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { IntakeInput } from "@/lib/contracts";
import { submitIntake } from "@/server/actions/patient";
import { ActionError, type Failure } from "../ActionError";
import { Ink } from "../Ink";
import { FieldError, Notice } from "../Notice";
import { PageHeading } from "../PageHeading";
import { PendingLink } from "../PendingLink";
import { field, label, narrow, outlineButton, primaryButton } from "../styles";
import { useAction } from "../useAction";

const EMPTY: Required<IntakeInput> = {
  whatBringsYou: "", goals: "", previousSupport: "", emergencyContactName: "", emergencyContactPhone: "",
};
const LEAVE = "Your answers are not sent yet. Leave without sending them?";

/** Asks before leaving by a link, by Back out of the site, or by closing the tab. */
function useLeaveWarning(unsaved: boolean) {
  useEffect(() => {
    if (!unsaved) return;
    const beforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    const click = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.("a[href]");
      const stays = !link || link.getAttribute("href")!.startsWith("tel:") || link.getAttribute("href")!.startsWith("#");
      if (!stays && !window.confirm(LEAVE)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", click, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", click, true);
    };
  }, [unsaved]);
}

export function IntakeForm({ bookingId, answered, heading, back }: {
  bookingId: string;
  answered: boolean;
  /** Shown until the answers are sent. */
  heading: ReactNode;
  back: ReactNode;
}) {
  const form = useRef<HTMLFormElement>(null);
  const { pending, run } = useAction();
  const [answers, setAnswers] = useState(EMPTY);
  const [error, setError] = useState<Failure | null>(null);
  const [sent, setSent] = useState(false);
  const changed = Object.values(answers).some((text) => text.trim() !== "");
  useLeaveWarning(!sent && changed);

  useEffect(() => {
    if (error?.fields) form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [error]);

  async function send(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const result = await run(() => submitIntake({ bookingId, intake: answers }));
    if (!result) return;
    if (!result.ok) return setError(result.error);
    setAnswers(EMPTY);
    setSent(true);
  }

  if (sent) {
    return (
      <div role="status">
        <PageHeading title="Thank you">Your therapist will read this before your session.</PageHeading>
        <div className={`${narrow} sm:pt-3 pb-14 text-center`}>
          <Ink name="breathing" className="mx-auto h-64 w-auto" />
          <PendingLink href="/account" className={`${outlineButton} relative mt-7`}>My profile</PendingLink>
        </div>
      </div>
    );
  }

  const input = (name: keyof IntakeInput, title: string, kind: "area" | "text" | "tel", help?: string) => {
    const common = {
      id: name, value: answers[name], className: field, "aria-invalid": Boolean(error?.fields?.[name]),
      "aria-describedby": `${name}-help ${name}-error`,
      onChange: (e: { target: { value: string } }) => setAnswers({ ...answers, [name]: e.target.value }),
    };
    return (
      <div>
        <label className={label} htmlFor={name}>{title}</label>
        {help && <p id={`${name}-help`} className="mb-1.5 text-muted-foreground">{help}</p>}
        {kind === "area" ? <textarea {...common} rows={5} maxLength={4000} /> : <input {...common} type={kind} maxLength={100} autoComplete="off" />}
        <FieldError id={`${name}-error`}>{error?.fields?.[name]}</FieldError>
      </div>
    );
  };

  return (
    <>
      {heading}
      <div className={`${narrow} sm:pt-1 pb-14`}>
        {back}
        <form ref={form} onSubmit={send} noValidate className="space-y-6">
          {answered && (
            <Notice tone="info">You have already sent your answers. They stay private, so they are not shown here. Write only what you want to change. The rest stays as it was.</Notice>
          )}
          {input("whatBringsYou", "What brings you here?", "area", "A few words are enough.")}
          {input("goals", "What do you hope will change?", "area")}
          {input("previousSupport", "Have you had support before?", "area")}
          <fieldset className="space-y-4">
            <legend className="mb-2 font-heading text-2xl tracking-[-0.04em]">Emergency contact</legend>
            <p>Someone we can call if we are worried about your safety.</p>
            {input("emergencyContactName", "Their name", "text")}
            {input("emergencyContactPhone", "Their mobile number", "tel")}
          </fieldset>
          {(!error?.fields || error.fields.form) && <ActionError error={error} />}
          <div className="flex flex-wrap gap-3">
            <button className={primaryButton} disabled={pending || (answered && !changed)}>{pending ? "Sending…" : "Send to my therapist"}</button>
            {!answered && <PendingLink href={`/account/bookings/${bookingId}`} className={`${outlineButton} relative`}>Skip for now</PendingLink>}
          </div>
        </form>
      </div>
    </>
  );
}
