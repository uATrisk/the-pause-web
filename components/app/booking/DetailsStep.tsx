"use client";

import { useEffect, useRef, useState } from "react";
import { checkDetails, type PatientDetails } from "@/lib/booking/machine";
import { formatPhone } from "@/lib/format";
import { FieldError } from "../Notice";
import { field, label, primaryButton } from "../styles";
import { Check } from "./Check";
import { PreviousButton, StepButtons } from "./StepBar";

const EMPTY: PatientDetails = {
  fullName: "", phone: "", isAdult: false, isInIndia: false, treatment: false, telehealth: false,
};

export function DetailsStep({ online, first, errors, onDraft, onNext, onPrevious }: {
  online: boolean;
  first: Partial<PatientDetails>;
  /** Messages from the server, by field name. */
  errors: Record<string, string>;
  /** Remembers what is typed, also when they go back without pressing Next. */
  onDraft: (details: PatientDetails) => void;
  onNext: (details: PatientDetails) => void;
  onPrevious: () => void;
}) {
  const form = useRef<HTMLFormElement>(null);
  const [details, setDetails] = useState<PatientDetails>({ ...EMPTY, ...first, phone: formatPhone(first.phone ?? "") });
  const [fields, setFields] = useState(errors);

  useEffect(() => {
    form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [fields]);

  function set(change: Partial<PatientDetails>) {
    const next = { ...details, ...change };
    setDetails(next);
    onDraft(next);
  }

  const text = (name: "fullName" | "phone", title: string, autoComplete: string) => (
    <div>
      <label className={label} htmlFor={name}>{title}</label>
      <input
        id={name} type={name === "phone" ? "tel" : "text"} autoComplete={autoComplete} className={field}
        value={details[name]} onChange={(e) => set({ [name]: e.target.value })} maxLength={100}
        aria-invalid={Boolean(fields[name])} aria-describedby={`${name}-error`}
      />
      <FieldError id={`${name}-error`}>{fields[name]}</FieldError>
    </div>
  );

  return (
    <form
      ref={form}
      noValidate
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        const wrong = checkDetails(details, online);
        if (Object.keys(wrong).length > 0) setFields(wrong);
        else onNext(details);
      }}
    >
      {text("fullName", "Full name", "name")}
      {text("phone", "Mobile number", "tel")}
      <fieldset>
        <legend className={label}>Please confirm</legend>
        <Check id="isAdult" checked={details.isAdult} onChange={(isAdult) => set({ isAdult })} error={fields.isAdult}>I am 18 or older.</Check>
        <Check id="isInIndia" checked={details.isInIndia} onChange={(isInIndia) => set({ isInIndia })} error={fields.isInIndia}>I am in India right now.</Check>
        <Check id="treatment" checked={details.treatment} onChange={(treatment) => set({ treatment })} error={fields["consents.treatment"]}>
          I agree to have a therapy session with the therapist I chose.
        </Check>
        {online && (
          <Check id="telehealth" checked={details.telehealth} onChange={(telehealth) => set({ telehealth })} error={fields["consents.telehealth"]}>
            I agree to have this session online. I will join from a private place, and I know an online session is not for emergencies.
          </Check>
        )}
      </fieldset>
      <StepButtons previous={<PreviousButton onClick={onPrevious} />}>
        <button className={`${primaryButton} sm:min-w-36`}>Next</button>
      </StepButtons>
    </form>
  );
}
