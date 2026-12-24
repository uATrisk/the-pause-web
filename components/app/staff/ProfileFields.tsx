"use client";

import { useRef, useState, type ChangeEvent } from "react";
import type { ApplicationDraft, TherapistInput, TopicDto } from "@/lib/contracts";
import { smallPhoto } from "@/lib/photo";
import { FieldError } from "../Notice";
import { Portrait } from "../Portrait";
import { field, label, outlineButton, quietButton } from "../styles";

type TextName = "name" | "title" | "qualifications" | "registration" | "bio" | "languages" | "email";
type NumberName = "sessionMinutes" | "feeClinicPaise" | "feeOnlinePaise";
type Wrong = Record<string, string>;
type Start = Partial<Omit<ApplicationDraft, "registration"> & { registration: string | null }>;

const number = (typed: string) => Number(typed.replace(/[₹,\s]/g, "") || NaN);
const paise = (typed: string) => (typed.trim() ? Math.round(number(typed) * 100) : null);
const rupees = (value: number | null | undefined) => (value == null ? "" : String(value / 100));

/** What is written in a therapist's profile. The admin's form and the therapist's own form share it. */
export function useProfile(start: Start, savedPhoto: string | null) {
  const [typed, setTyped] = useState<Record<TextName | NumberName, string>>({
    name: start.name ?? "",
    title: start.title ?? "",
    qualifications: start.qualifications ?? "",
    registration: start.registration ?? "",
    bio: start.bio ?? "",
    languages: start.languages?.join(", ") ?? "",
    email: start.email ?? "",
    sessionMinutes: start.sessionMinutes ? String(start.sessionMinutes) : "",
    feeClinicPaise: rupees(start.feeClinicPaise),
    feeOnlinePaise: rupees(start.feeOnlinePaise),
  });
  const [chosen, setChosen] = useState(start.topicSlugs ?? []);
  /** Left undefined, the saved photo stays. */
  const [photo, setPhoto] = useState<string | null | undefined>(undefined);
  const [saved, setSaved] = useState(savedPhoto);
  const input = (): TherapistInput => ({
    name: typed.name,
    title: typed.title,
    qualifications: typed.qualifications,
    registration: typed.registration,
    bio: typed.bio,
    languages: typed.languages.split(/,|;|\/|\n|\s+(?:and|&)\s+/i).map((l) => l.trim()).filter(Boolean),
    topicSlugs: chosen,
    sessionMinutes: number(typed.sessionMinutes),
    feeClinicPaise: paise(typed.feeClinicPaise),
    feeOnlinePaise: paise(typed.feeOnlinePaise),
    ...(photo === undefined ? {} : { photo }),
  });
  const picture = photo === undefined ? saved : photo && `data:image/jpeg;base64,${photo}`;
  return {
    typed, chosen, setChosen, setPhoto, input, picture,
    /** The server has the new photo now, so it need not be sent again. */
    photoSaved: () => { setSaved(picture); setPhoto(undefined); },
    type: (name: TextName | NumberName, value: string) => setTyped((all) => ({ ...all, [name]: value })),
  };
}

export type Profile = ReturnType<typeof useProfile>;

export function PhotoField({ profile: { picture, setPhoto }, error }: { profile: Profile; error?: string }) {
  const file = useRef<HTMLInputElement>(null);
  const [unreadable, setUnreadable] = useState(false);

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const [picked] = event.target.files ?? [];
    event.target.value = "";
    if (!picked) return;
    setUnreadable(false);
    try {
      setPhoto(await smallPhoto(picked));
    } catch {
      setUnreadable(true);
    }
  }

  return (
    <div role="group" aria-label="Photo">
      <div className="flex items-center gap-5">
        <Portrait photoUrl={picture} className="w-20" />
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          <button type="button" className={outlineButton} onClick={() => file.current?.click()}>{picture ? "Change photo" : "Add a photo"}</button>
          {picture && <button type="button" className={quietButton} onClick={() => setPhoto(null)}>Remove</button>}
        </div>
      </div>
      <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" aria-label="Photo file" onChange={choose} />
      <div aria-live="polite">
        <FieldError id="photo-error">{unreadable ? "This file could not be read as a photo. Choose a JPG or PNG." : error}</FieldError>
      </div>
    </div>
  );
}

export function TextField({ profile, name, title, help, wrong, kind = "line", fill = "off" }: {
  profile: Profile;
  name: TextName;
  title: string;
  help?: string;
  wrong: Wrong;
  kind?: "line" | "area" | "email";
  /** What the phone may fill in by itself. */
  fill?: string;
}) {
  const message = wrong[name] ?? Object.entries(wrong).find(([key]) => key.startsWith(`${name}.`))?.[1];
  const common = {
    id: name, className: field, value: profile.typed[name], autoComplete: fill,
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => profile.type(name, e.target.value),
    "aria-invalid": Boolean(message), "aria-describedby": `${name}-help ${name}-error`,
  };
  return (
    <div>
      <label className={label} htmlFor={name}>{title}</label>
      {kind === "area"
        ? <textarea {...common} rows={4} maxLength={1500} />
        : <input {...common} maxLength={200} {...(kind === "email" && { type: "email", inputMode: "email" })} />}
      {help && <p id={`${name}-help`} className="mt-1.5 text-muted-foreground">{help}</p>}
      <FieldError id={`${name}-error`}>{message}</FieldError>
    </div>
  );
}

export function TopicsField({ profile: { chosen, setChosen }, topics, wrong }: { profile: Profile; topics: TopicDto[]; wrong: Wrong }) {
  return (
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
  );
}

const NUMBERS: [NumberName, string][] = [["sessionMinutes", "Minutes"], ["feeClinicPaise", "Clinic ₹"], ["feeOnlinePaise", "Online ₹"]];

/** Three short numbers in one row. Their messages stand together below them. */
export function SessionFields({ profile, wrong }: { profile: Profile; wrong: Wrong }) {
  return (
    <div>
      <div className="grid grid-cols-3 gap-3">
        {NUMBERS.map(([name, title]) => (
          <div key={name} className="min-w-0">
            <label className={label} htmlFor={name}>{title}</label>
            <input
              id={name} className={field} value={profile.typed[name]} autoComplete="off" inputMode="numeric" maxLength={10}
              onChange={(e) => profile.type(name, e.target.value)}
              aria-invalid={Boolean(wrong[name])} aria-describedby="session-help session-error"
            />
          </div>
        ))}
      </div>
      <p id="session-help" className="mt-1.5 text-muted-foreground">Leave a fee empty if it isn’t offered.</p>
      <FieldError id="session-error">{wrong.sessionMinutes ?? wrong.feeClinicPaise ?? wrong.feeOnlinePaise}</FieldError>
    </div>
  );
}
