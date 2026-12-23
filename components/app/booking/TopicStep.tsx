"use client";

import { useState } from "react";
import type { TopicDto } from "@/lib/contracts";
import { CallClinic } from "../CallClinic";
import { Sketch, type SketchName } from "../Sketch";
import { primaryButton } from "../styles";
import { Choice } from "./Choice";

const STAMPS: Record<string, [SketchName, string]> = {
  "work-stress": ["notebook", "bg-[#ff945b]"],
  worry: ["tangle", "bg-[#ff90be]"],
  "low-mood": ["rain", "bg-[#76ccff]"],
  sleep: ["moon", "bg-[#87dbaf]"],
};

export function TopicStep({ topics, value, onNext }: { topics: TopicDto[]; value: string | null; onNext: (slug: string) => void }) {
  const [topic, setTopic] = useState(value);
  if (topics.length === 0) return <p><CallClinic before="Online booking is not ready yet. To arrange a session, call us on" />.</p>;
  return (
    <form onSubmit={(event) => { event.preventDefault(); if (topic) onNext(topic); }}>
      <fieldset className="space-y-3">
        <legend className="sr-only">What do you need help with?</legend>
        {topics.map(({ slug, label }) => {
          const [sketch, colour] = STAMPS[slug] ?? ["pause", "bg-[#c9e1f5]"];
          return (
            <Choice key={slug} name="topic" checked={topic === slug} onChange={() => setTopic(slug)}>
              <span className="mr-auto text-lg font-bold">{label}</span>
              <span className={`grid size-11 place-items-center rounded-lg ${colour}`}><Sketch name={sketch} className="size-8" /></span>
            </Choice>
          );
        })}
      </fieldset>
      <button className={`${primaryButton} mt-7 max-sm:w-full`} disabled={!topic}>Continue</button>
    </form>
  );
}
