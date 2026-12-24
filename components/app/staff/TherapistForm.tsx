"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import type { StaffTherapistDto, TopicDto } from "@/lib/contracts";
import { smallPhoto } from "@/lib/photo";
import { addTherapist, changeTherapist } from "@/server/actions/therapists";
import { ActionError, type Failure } from "../ActionError";
import { Check } from "../booking/Check";
import { FieldError } from "../Notice";
import { PendingLink } from "../PendingLink";
import { Portrait } from "../Portrait";
import { field, label, outlineButton, primaryButton, quietButton } from "../styles";
import { useAction } from "../useAction";

type TextField = "name" | "title" | "qualifications" | "registration" | "bio" | "languages" | "sessionMinutes" | "feeClinicPaise" | "feeOnlinePaise";

const number = (typed: string) => Number(typed.replace(/[₹,\s]/g, "") || NaN);
const paise = (typed: string) => (typed.trim() ? Math.round(number(typed) * 100) : null);
const rupees = (value: number | null | undefined) => (value == null ? "" : String(value / 100));

export function TherapistForm({ topics, therapist }: { topics: TopicDto[]; therapist?: StaffTherapistDto }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const { pending, run } = useAction();
  const [typed, setTyped] = useState<Record<TextField, string>>({
    name: therapist?.name ?? "",
    title: therapist?.title ?? "",
    qualifications: therapist?.qualifications ?? "",
    registration: therapist?.registration ?? "",
    bio: therapist?.bio ?? "",
    languages: therapist?.languages.join(", ") ?? "",
    sessionMinutes: therapist ? String(therapist.sessionMinutes) : "",
    feeClinicPaise: rupees(therapist?.feeClinicPaise),
    feeOnlinePaise: rupees(therapist?.feeOnlinePaise),
  });
  const [chosen, setChosen] = useState(therapist?.topicSlugs ?? []);
  const [isDemo, setIsDemo] = useState(false);
  /** Left undefined, the saved photo stays. */
  const [photo, setPhoto] = useState<string | null | undefined>(undefined);
  const [photoError, setPhotoError] = useState("");
  const [error, setError] = useState<Failure | null>(null);
  const [saved, setSaved] = useState(false);
  const wrong = error?.fields ?? {};
  const picture = photo === undefined ? therapist?.photoUrl ?? null : photo && `data:image/jpeg;base64,${photo}`;

  useEffect(() => {
    if (error?.fields) form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [error]);

  async function choosePhoto(event: ChangeEvent<HTMLInputElement>) {
    const [picked] = event.target.files ?? [];
    event.target.value = "";
    if (!picked) return;
    setPhotoError("");
    try {
      setPhoto(await smallPhoto(picked));
    } catch {
      setPhotoError("This file could not be read as a photo. Choose a JPG or PNG.");
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const input = {
      name: typed.name,
      title: typed.title,
      qualifications: typed.qualifications,
      registration: typed.registration,
      bio: typed.bio,
      languages: typed.languages.split(",").map((l) => l.trim()).filter(Boolean),
      topicSlugs: chosen,
      sessionMinutes: number(typed.sessionMinutes),
      feeClinicPaise: paise(typed.feeClinicPaise),
      feeOnlinePaise: paise(typed.feeOnlinePaise),
      ...(photo === undefined ? {} : { photo }),
    };
    const result = await run(() => (therapist ? changeTherapist({ id: therapist.id, therapist: input }) : addTherapist({ therapist: input, isDemo })));
    if (!result) return;
    if (!result.ok) return setError(result.error);
    setSaved(true);
    router.push(`/coordinator/therapists/${result.data.id}`);
  }

  const text = (name: TextField, title: string, help?: string, kind: "line" | "area" = "line") => {
    const message = wrong[name] ?? Object.entries(wrong).find(([key]) => key.startsWith(`${name}.`))?.[1];
    const common = {
      id: name, className: field, value: typed[name], autoComplete: "off",
      onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setTyped({ ...typed, [name]: e.target.value }),
      "aria-invalid": Boolean(message), "aria-describedby": `${name}-help ${name}-error`,
    };
    return (
      <div>
        <label className={label} htmlFor={name}>{title}</label>
        {kind === "area" ? <textarea {...common} rows={4} maxLength={1500} /> : <input {...common} maxLength={200} />}
        {help && <p id={`${name}-help`} className="mt-1.5 text-muted-foreground">{help}</p>}
        <FieldError id={`${name}-error`}>{message}</FieldError>
      </div>
    );
  };

  /** Three short numbers in one row. Their messages stand together below them. */
  const number3 = (name: "sessionMinutes" | "feeClinicPaise" | "feeOnlinePaise", title: string) => (
    <div className="min-w-0">
      <label className={label} htmlFor={name}>{title}</label>
      <input
        id={name} className={field} value={typed[name]} autoComplete="off" inputMode="numeric" maxLength={10}
        onChange={(e) => setTyped({ ...typed, [name]: e.target.value })}
        aria-invalid={Boolean(wrong[name])} aria-describedby="session-help session-error"
      />
    </div>
  );

  const busy = pending || saved;
  return (
    <form ref={form} onSubmit={save} noValidate className="space-y-5">
      <div role="group" aria-label="Photo">
        <div className="flex items-center gap-5">
          <Portrait photoUrl={picture} className="w-20" />
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <button type="button" className={outlineButton} onClick={() => file.current?.click()}>{picture ? "Change photo" : "Add a photo"}</button>
            {picture && <button type="button" className={quietButton} onClick={() => setPhoto(null)}>Remove</button>}
          </div>
        </div>
        <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" aria-label="Photo file" onChange={choosePhoto} />
        <div aria-live="polite"><FieldError id="photo-error">{photoError || wrong.photo}</FieldError></div>
      </div>
      {text("name", "Name")}
      {text("title", "Job title")}
      {text("qualifications", "Qualifications")}
      {text("registration", "Registration number (optional)")}
      {text("bio", "About", undefined, "area")}
      {text("languages", "Languages", "With a comma between them")}
      <fieldset aria-describedby="topics-error">
        <legend className={label}>Topics</legend>
        <div className="flex flex-wrap gap-2">
          {topics.map((t, i) => (
            <label key={t.slug} className="relative flex min-h-11 cursor-pointer items-center rounded-full border border-[#7d8fa0] bg-white px-4 font-bold transition-colors duration-200 hover:bg-[#f3f8fc] has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ring">
              <input
                type="checkbox" className="sr-only" checked={chosen.includes(t.slug)}
                aria-invalid={i === 0 && Boolean(wrong.topicSlugs)}
                onChange={(e) => setChosen(e.target.checked ? [...chosen, t.slug] : chosen.filter((slug) => slug !== t.slug))}
              />
              {t.label}
            </label>
          ))}
        </div>
        <FieldError id="topics-error">{wrong.topicSlugs}</FieldError>
      </fieldset>
      <div>
        <div className="grid grid-cols-3 gap-3">
          {number3("sessionMinutes", "Minutes")}
          {number3("feeClinicPaise", "Clinic ₹")}
          {number3("feeOnlinePaise", "Online ₹")}
        </div>
        <p id="session-help" className="mt-1.5 text-muted-foreground">Leave a fee empty if it isn’t offered.</p>
        <FieldError id="session-error">{wrong.sessionMinutes ?? wrong.feeClinicPaise ?? wrong.feeOnlinePaise}</FieldError>
      </div>
      {!therapist && <Check id="isDemo" checked={isDemo} onChange={setIsDemo}>Test profile, not a real person</Check>}
      {!error?.fields && <ActionError error={error} />}
      <button className={`${primaryButton} max-sm:w-full`} disabled={busy}>{busy ? "Saving…" : therapist ? "Save changes" : "Add therapist"}</button>
      {therapist && <PendingLink href={`/coordinator/therapists/${therapist.id}`} className={`${quietButton} relative max-sm:w-full max-sm:justify-center sm:ml-5`}>Cancel</PendingLink>}
    </form>
  );
}
