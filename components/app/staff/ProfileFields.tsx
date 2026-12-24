"use client";

import { useRef, useState, type ChangeEvent } from "react";
import type { ApplicationDraft, TherapistInput, TopicDto } from "@/lib/contracts";
import { smallPhoto } from "@/lib/photo";
import { LANGUAGES, tidyLanguages, tidyList, tidyName, tidyNumber, tidyTitle } from "@/lib/tidy";
import { FieldError } from "../Notice";
import { Portrait } from "../Portrait";
import { field, inRow, label, outlineButton, quietButton } from "../styles";

type TextName = "name" | "title" | "qualifications" | "registration" | "bio" | "email";
type NumberName = "sessionMinutes" | "feeClinicPaise" | "feeOnlinePaise";
type Wrong = Record<string, string>;
type Start = Partial<Omit<ApplicationDraft, "registration"> & { registration: string | null }>;

const paise = (typed: string) => (typed.trim() ? Math.round(tidyNumber(typed) * 100) : null);
/** Tidied as soon as someone leaves the box, so they see what patients will see. */
const TIDY: Partial<Record<TextName, (typed: string) => string>> = { name: tidyName, title: tidyTitle, qualifications: tidyList };
const rupees = (value: number | null | undefined) => (value == null ? "" : String(value / 100));

/** What is written in a therapist's profile. The admin's form and the therapist's own form share it. */
export function useProfile(start: Start, savedPhoto: string | null) {
  const [typed, setTyped] = useState<Record<TextName | NumberName, string>>({
    name: start.name ?? "",
    title: start.title ?? "",
    qualifications: start.qualifications ?? "",
    registration: start.registration ?? "",
    bio: start.bio ?? "",
    email: start.email ?? "",
    sessionMinutes: start.sessionMinutes ? String(start.sessionMinutes) : "",
    feeClinicPaise: rupees(start.feeClinicPaise),
    feeOnlinePaise: rupees(start.feeOnlinePaise),
  });
  const [languages, setLanguages] = useState(tidyLanguages(start.languages ?? []));
  /** Typed beside the list, and perhaps never added. It counts all the same. */
  const [otherLanguage, setOtherLanguage] = useState("");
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
    languages: tidyLanguages([...languages, otherLanguage]),
    topicSlugs: chosen,
    sessionMinutes: tidyNumber(typed.sessionMinutes),
    feeClinicPaise: paise(typed.feeClinicPaise),
    feeOnlinePaise: paise(typed.feeOnlinePaise),
    ...(photo === undefined ? {} : { photo }),
  });
  const picture = photo === undefined ? saved : photo && `data:image/jpeg;base64,${photo}`;
  return {
    typed, languages, setLanguages, otherLanguage, setOtherLanguage, chosen, setChosen, setPhoto, input, picture,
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
          <button type="button" className={`${outlineButton} ${inRow}`} onClick={() => file.current?.click()}>{picture ? "Change photo" : "Add a photo"}</button>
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
  const message = wrong[name];
  const common = {
    id: name, className: field, value: profile.typed[name], autoComplete: fill,
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => profile.type(name, e.target.value),
    onBlur: () => profile.type(name, (TIDY[name] ?? ((text: string) => text))(profile.typed[name])),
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

const chip = "relative flex min-h-11 cursor-pointer items-center rounded-full border border-[#7d8fa0] bg-white px-4 font-bold transition-colors duration-200 hover:bg-[#f3f8fc] has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ring";
/** Enough to tap for most people. The others can be typed. */
const COMMON = LANGUAGES.slice(0, 12);

export function LanguagesField({ profile, title, wrong }: { profile: Profile; title: string; wrong: Wrong }) {
  const { languages, setLanguages, otherLanguage, setOtherLanguage } = profile;
  const message = wrong.languages ?? Object.entries(wrong).find(([key]) => key.startsWith("languages."))?.[1];
  const listed = tidyLanguages([...COMMON, ...languages]);

  function add() {
    setLanguages(tidyLanguages([...languages, otherLanguage]));
    setOtherLanguage("");
  }

  return (
    <fieldset aria-describedby="languages-error">
      <legend className={label}>{title}</legend>
      <div className="flex flex-wrap gap-2">
        {listed.map((name, i) => (
          <label key={name} className={chip}>
            <input
              type="checkbox" className="sr-only" checked={languages.includes(name)} aria-invalid={i === 0 && Boolean(message)}
              onChange={(e) => setLanguages(e.target.checked ? tidyLanguages([...languages, name]) : languages.filter((l) => l !== name))}
            />
            {name}
          </label>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <input
          aria-label="Another language" placeholder="Another language" className={field} value={otherLanguage} autoComplete="off" autoCapitalize="words" maxLength={60}
          enterKeyHint="done" onChange={(e) => setOtherLanguage(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
            e.preventDefault();
            add();
          }}
        />
        <button type="button" className={`${outlineButton} ${inRow} shrink-0`} disabled={!otherLanguage.trim()} onClick={add}>Add</button>
      </div>
      <FieldError id="languages-error">{message}</FieldError>
    </fieldset>
  );
}

export function TopicsField({ profile: { chosen, setChosen }, topics, wrong }: { profile: Profile; topics: TopicDto[]; wrong: Wrong }) {
  return (
    <fieldset aria-describedby="topics-error">
      <legend className={label}>Topics</legend>
      <div className="flex flex-wrap gap-2">
        {topics.map((t, i) => (
          <label key={t.slug} className={chip}>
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
