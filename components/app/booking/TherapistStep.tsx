"use client";

import { useState, type ReactNode } from "react";
import { helpsWith, suited } from "@/lib/booking/match";
import { NOT_SURE, type BookableTherapistDto, type TopicDto } from "@/lib/contracts";
import { indiaDate, shortDay } from "@/lib/dates";
import { feeText, formatTime } from "@/lib/format";
import { CallClinic } from "../CallClinic";
import { Empty } from "../Empty";
import { Portrait } from "../Portrait";
import { outlineButton } from "../styles";
import { warmSlots } from "../useSlots";
import { StepBar } from "./StepBar";

export function TherapistStep({ therapists: all, topics, chosen, value, missed, onDraft, onNext, onPrevious }: {
  therapists: BookableTherapistDto[];
  topics: TopicDto[];
  /** The topics from the step before. */
  chosen: string[];
  value: string | null;
  /** The therapist they came for, who does not see people for these topics. */
  missed: string | null;
  /** Remembers the choice, also when they go back without pressing Next. */
  onDraft: (slug: string) => void;
  onNext: (slug: string) => void;
  onPrevious: () => void;
}) {
  // Those who help with most of the topics first. Among equals, those with a free time first.
  const therapists = suited(all, chosen)
    .sort((a, b) => helpsWith(b, chosen) - helpsWith(a, chosen) || Number(b.nextFree !== null) - Number(a.nextFree !== null));
  const [slug, setSlug] = useState(therapists.some((t) => t.slug === value) ? value : null);
  if (therapists.length === 0) {
    return (
      <Empty sketch="chair" title="Nobody is free to book for this yet">
        <p><CallClinic before="We can still help you find someone. Call us on" />.</p>
        <button type="button" className={`${outlineButton} mt-5`} onClick={onPrevious}>Choose another topic</button>
      </Empty>
    );
  }
  return (
    <form onSubmit={(event) => { event.preventDefault(); if (slug) onNext(slug); }}>
      {missed && <p className="mb-5 text-lg">{missed} doesn’t see people for this. {therapists.length === 1 ? "This therapist does." : "These therapists do."}</p>}
      <fieldset className="space-y-4">
        <legend className="sr-only">Choose a therapist</legend>
        {therapists.map((t) => (
          <TherapistCard
            key={t.id} therapist={t} topics={topics} chosen={chosen} checked={slug === t.slug}
            onChange={() => { setSlug(t.slug); onDraft(t.slug); warmSlots(t.slug); }}
          />
        ))}
      </fieldset>
      <StepBar ready={slug !== null} missing="Choose a therapist." onPrevious={onPrevious} className="mt-3 sm:mt-6" />
    </form>
  );
}

/** Everything someone compares, and the whole card can be tapped. Who they are in full opens inside the card. */
function TherapistCard({ therapist: t, topics, chosen, checked, onChange }: {
  therapist: BookableTherapistDto;
  topics: TopicDto[];
  chosen: string[];
  checked: boolean;
  onChange: () => void;
}) {
  const [open, setOpen] = useState(false);
  const id = `therapist-${t.slug}`;
  // What this person asked for stands first.
  const helps = topics.filter(({ slug }) => slug !== NOT_SURE && t.topicSlugs.includes(slug))
    .sort((a, b) => Number(chosen.includes(b.slug)) - Number(chosen.includes(a.slug)));
  return (
    <div
      data-choice=""
      className="relative rounded-2xl border border-line bg-white transition-[background-color,border-color] duration-200 hover:bg-[#f9fcfe] has-checked:border-primary has-checked:bg-[#eef6fc] has-checked:shadow-[inset_0_0_0_1px_var(--primary)] has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ring"
    >
      <div className="p-4 pb-1 sm:p-5 sm:pb-1">
        <div className="flex gap-4">
          <Portrait photoUrl={t.photoUrl} className="w-20 self-start sm:w-24" />
          <div className="min-w-0 flex-1">
            <div className="flex items-start gap-3">
              {/* The label covers the card, so a tap anywhere on it chooses. */}
              <label htmlFor={id} className="mr-auto min-w-0 cursor-pointer font-heading text-2xl leading-tight tracking-[-0.04em] break-words after:absolute after:inset-0 after:rounded-2xl">{t.name}</label>
              <input
                id={id} type="radio" name="therapist" checked={checked} onChange={onChange} aria-describedby={`${id}-facts`}
                className="relative z-1 mt-1 size-5 shrink-0 cursor-pointer accent-primary outline-none"
              />
            </div>
            <p className="mt-1 flex flex-wrap gap-x-1.5 leading-snug font-bold">{feeText(t).split(/(?<=,) /).map((fee) => <span key={fee}>{fee}</span>)}</p>
            <p className="mt-1 leading-snug text-muted-foreground">{t.title}</p>
            {t.isDemo && <p className="mt-1 text-sm text-muted-foreground">Test profile</p>}
          </div>
        </div>
        <dl id={`${id}-facts`} className="mt-4 space-y-2 leading-snug">
          {helps.length > 0 && <Fact name="Helps with">{helps.map(({ label }) => label).join(", ")}</Fact>}
          <Fact name="Speaks">{t.languages.join(", ")}</Fact>
          <Fact name="Session">{t.sessionMinutes} minutes</Fact>
          <Fact name="Next free">
            {t.nextFree
              ? <span className="font-bold text-accent">{shortDay(indiaDate(t.nextFree))}, {formatTime(t.nextFree)}</span>
              : "No free times right now"}
          </Fact>
        </dl>
        <div id={`${id}-more`} hidden={!open} className="mt-4 space-y-2 border-t pt-4 leading-relaxed">
          <p className="font-bold">{t.qualifications}</p>
          <p className="whitespace-pre-line">{t.bio}</p>
          {t.registration && <p>Registration: {t.registration}</p>}
        </div>
        <button
          type="button" aria-expanded={open} aria-controls={`${id}-more`} onClick={() => setOpen(!open)}
          className="relative z-1 -ml-1 inline-flex min-h-11 cursor-pointer items-center px-1 font-bold underline decoration-1 underline-offset-4 hover:text-accent"
        >
          {open ? "Read less" : "Read more"}<span className="sr-only"> about {t.name}</span>
        </button>
      </div>
    </div>
  );
}

function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[5.75rem_minmax(0,1fr)] gap-x-2">
      <dt className="text-muted-foreground">{name}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}
