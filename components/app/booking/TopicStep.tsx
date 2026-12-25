"use client";

import { useState } from "react";
import { MAX_OWN_WORDS, MAX_TOPICS, NOT_SURE, type TopicDto } from "@/lib/contracts";
import { CallClinic } from "../CallClinic";
import { useClinic } from "../ClinicProvider";
import { Ink, type InkName } from "../Ink";
import { field, label as fieldLabel } from "../styles";
import { Choice } from "./Choice";
import { StepBar } from "./StepBar";

const DRAWINGS: Record<string, InkName> = {
  "work-stress": "papers",
  burnout: "flower",
  worry: "tangle",
  "low-mood": "cloud",
  sleep: "moon",
};

/** Up to three topics, and room for the person's own words when none of them fits. */
export function TopicStep({ topics, chosen: first, ownWords, onNext }: {
  topics: TopicDto[];
  chosen: string[];
  ownWords: string;
  onNext: (chosen: string[], ownWords: string) => void;
}) {
  const mayWrite = useClinic().ownWords;
  const [chosen, setChosen] = useState(first);
  const [words, setWords] = useState(ownWords);
  if (topics.length === 0) return <p><CallClinic before="Online booking is not ready yet. To arrange a session, call us on" />.</p>;

  const full = chosen.length >= MAX_TOPICS;
  return (
    <form onSubmit={(event) => { event.preventDefault(); if (chosen.length > 0) onNext(chosen, mayWrite && chosen.includes(NOT_SURE) ? words.trim() : ""); }}>
      <p aria-live="polite" className="mb-4 text-lg">{full ? `That’s ${MAX_TOPICS}. Untick one to choose another.` : `Choose up to ${MAX_TOPICS}.`}</p>
      <fieldset className="space-y-3">
        <legend className="sr-only">What do you need help with? Choose up to {MAX_TOPICS}.</legend>
        {topics.map(({ slug, label }) => {
          const on = chosen.includes(slug);
          return (
            <div key={slug}>
              <Choice many name="topic" checked={on} disabled={full && !on} onChange={() => setChosen(on ? chosen.filter((s) => s !== slug) : [...chosen, slug])}>
                <span className="mr-auto min-w-0 text-lg leading-snug font-bold break-words">{label}</span>
                <Ink name={DRAWINGS[slug] ?? "unsure"} className="size-14" />
              </Choice>
              {slug === NOT_SURE && on && mayWrite && (
                <div className="app-step px-1 pt-4 pb-2">
                  <label className={fieldLabel} htmlFor="own-words">Say it in your own words <span className="font-normal text-muted-foreground">(optional)</span></label>
                  <textarea
                    id="own-words" rows={3} maxLength={MAX_OWN_WORDS} className={`${field} field-sizing-content min-h-24`} value={words}
                    onChange={(event) => setWords(event.target.value)} aria-describedby="own-words-help"
                  />
                  <p id="own-words-help" className="mt-1.5 text-muted-foreground">Only your therapist reads this.</p>
                </div>
              )}
            </div>
          );
        })}
      </fieldset>
      <StepBar ready={chosen.length > 0} missing="Choose at least one." className="mt-4 sm:mt-7" />
    </form>
  );
}
