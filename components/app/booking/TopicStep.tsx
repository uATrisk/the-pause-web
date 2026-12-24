"use client";

import { useState } from "react";
import type { TopicDto } from "@/lib/contracts";
import { CallClinic } from "../CallClinic";
import { Stamp, type SketchName } from "../Sketch";
import { primaryButton } from "../styles";
import { Choice } from "./Choice";

const DRAWINGS: Record<string, SketchName> = {
  "work-stress": "notebook",
  burnout: "battery",
  worry: "tangle",
  "low-mood": "rain",
  sleep: "moon",
};

export function TopicStep({ topics, value, onNext }: { topics: TopicDto[]; value: string | null; onNext: (slug: string) => void }) {
  const [topic, setTopic] = useState(value);
  if (topics.length === 0) return <p><CallClinic before="Online booking is not ready yet. To arrange a session, call us on" />.</p>;
  return (
    <form onSubmit={(event) => { event.preventDefault(); if (topic) onNext(topic); }}>
      <fieldset className="space-y-3">
        <legend className="sr-only">What do you need help with?</legend>
        {topics.map(({ slug, label }) => (
          <Choice key={slug} name="topic" checked={topic === slug} onChange={() => setTopic(slug)}>
            <span className="mr-auto text-lg leading-snug font-bold">{label}</span>
            <Stamp name={DRAWINGS[slug] ?? "people"} className="size-11" />
          </Choice>
        ))}
      </fieldset>
      <div className="app-stay mt-4 sm:mt-7"><button className={`${primaryButton} max-sm:w-full`} disabled={!topic}>Continue</button></div>
    </form>
  );
}
