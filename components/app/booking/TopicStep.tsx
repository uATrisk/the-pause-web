"use client";

import { useState } from "react";
import type { TopicDto } from "@/lib/contracts";
import { CallClinic } from "../CallClinic";
import { Ink, type InkName } from "../Ink";
import { Choice } from "./Choice";
import { ContinueBar } from "./ContinueBar";

const DRAWINGS: Record<string, InkName> = {
  "work-stress": "papers",
  burnout: "flower",
  worry: "tangle",
  "low-mood": "cloud",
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
            <Ink name={DRAWINGS[slug] ?? "unsure"} className="size-14" />
          </Choice>
        ))}
      </fieldset>
      <ContinueBar ready={topic !== null} className="mt-4 sm:mt-7" />
    </form>
  );
}
