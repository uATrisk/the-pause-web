"use client";

import { useState } from "react";
import type { BookableTherapistDto, TherapistDto } from "@/lib/contracts";
import { indiaDate, shortDay } from "@/lib/dates";
import { formatFee, formatTime } from "@/lib/format";
import { CallClinic } from "../CallClinic";
import { Empty } from "../Empty";
import { Portrait } from "../Portrait";
import { outlineButton } from "../styles";
import { warmSlots } from "../useSlots";
import { Choice } from "./Choice";
import { ContinueBar } from "./ContinueBar";

export function feeText({ feeClinicPaise, feeOnlinePaise }: Pick<TherapistDto, "feeClinicPaise" | "feeOnlinePaise">): string {
  if (feeClinicPaise === null) return feeOnlinePaise === null ? "" : `${formatFee(feeOnlinePaise)} online`;
  if (feeOnlinePaise === null || feeOnlinePaise === feeClinicPaise) return formatFee(feeClinicPaise);
  return `${formatFee(feeClinicPaise)} at the clinic, ${formatFee(feeOnlinePaise)} online`;
}

export function TherapistStep({ therapists: all, value, missed, onNext, onOtherTopic }: {
  therapists: BookableTherapistDto[];
  value: string | null;
  /** The therapist they came for, who does not see people for this topic. */
  missed: string | null;
  onNext: (slug: string) => void;
  onOtherTopic: () => void;
}) {
  // Those with a free time first.
  const therapists = [...all].sort((a, b) => Number(b.nextFree !== null) - Number(a.nextFree !== null));
  const [slug, setSlug] = useState(therapists.some((t) => t.slug === value) ? value : null);
  if (therapists.length === 0) {
    return (
      <Empty sketch="chair" title="Nobody is free to book for this yet">
        <p><CallClinic before="We can still help you find someone. Call us on" />.</p>
        <button type="button" className={`${outlineButton} mt-5`} onClick={onOtherTopic}>Choose another topic</button>
      </Empty>
    );
  }
  return (
    <form onSubmit={(event) => { event.preventDefault(); if (slug) onNext(slug); }}>
      {missed && <p className="mb-4 text-lg">{missed} doesn’t see people for this topic. {therapists.length === 1 ? "This therapist does." : "These therapists do."}</p>}
      <fieldset className="space-y-4">
        <legend className="sr-only">Choose a therapist</legend>
        {therapists.map((t) => (
          <div key={t.id}>
            <Choice name="therapist" checked={slug === t.slug} onChange={() => { setSlug(t.slug); warmSlots(t.slug); }}>
              <span className="min-w-0">
                <span className="block font-heading text-2xl tracking-[-0.04em]">{t.name}</span>
                {t.isDemo && <span className="block text-muted-foreground">Test profile</span>}
                <span className="mt-1 block">{t.qualifications}</span>
                <span className="block text-muted-foreground">{t.languages.join(", ")}</span>
                <span className="mt-1 block font-bold">{t.sessionMinutes} minutes, {feeText(t)}</span>
                <span className="mt-1 block text-accent">{t.nextFree ? `Next free: ${shortDay(indiaDate(t.nextFree))}, ${formatTime(t.nextFree)}` : "No free times right now"}</span>
              </span>
              {t.photoUrl && <Portrait photoUrl={t.photoUrl} className="ml-auto w-18 self-start sm:w-20" />}
            </Choice>
            <details className="px-4">
              <summary className="flex min-h-11 w-fit cursor-pointer items-center font-bold underline decoration-1 underline-offset-4 hover:text-accent">
                Read more<span className="sr-only"> about {t.name}</span>
              </summary>
              <div className="space-y-2 pb-3 leading-relaxed">
                <p className="font-bold">{t.title}</p>
                <p className="whitespace-pre-line">{t.bio}</p>
                {t.registration && <p>Registration: {t.registration}</p>}
              </div>
            </details>
          </div>
        ))}
      </fieldset>
      <ContinueBar ready={slug !== null} className="mt-3 sm:mt-5" />
    </form>
  );
}
