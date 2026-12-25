import { useState } from "react";
import { changeRule, hoursInWords } from "@/lib/clinic";
import type { SlotDto, TherapistDto } from "@/lib/contracts";
import { formatDate, formatFee, formatPlace, formatTime } from "@/lib/format";
import { useClinic } from "../ClinicProvider";
import { Details } from "../Details";
import { LongText } from "../LongText";
import { primaryButton } from "../styles";
import { PreviousButton, StepButtons } from "./StepBar";

export function PayStep({ therapist, slot, audioOnly, topics, ownWords, holdExpiresAt, pending, payment, onPay, onPrevious }: {
  therapist: TherapistDto;
  slot: SlotDto;
  audioOnly: boolean;
  topics: string[];
  ownWords: string;
  holdExpiresAt: string | null;
  pending: boolean;
  payment: "ready" | "checking" | "confirmed";
  onPay: () => void;
  onPrevious: () => void;
}) {
  const clinic = useClinic();
  const [now] = useState(() => Date.now());
  const changeable = Date.parse(slot.startsAt) - now >= clinic.changeHours * 3_600_000;
  return (
    <>
      <Details
        items={[
          ["Therapist", therapist.name],
          ["Date", formatDate(slot.startsAt)],
          ["Time", `${formatTime(slot.startsAt)} to ${formatTime(slot.endsAt)}`],
          ["Where", formatPlace({ format: slot.format, audioOnly })],
          [topics.length === 1 ? "Topic" : "Topics", <ul key="topics" className="space-y-0.5">{topics.map((topic) => <li key={topic}>{topic}</li>)}</ul>, "below"],
          ...(ownWords ? [["In your own words", <LongText key="words" text={ownWords} />, "below"] as const] : []),
          ["Fee", <strong key="fee" className="text-foreground">{formatFee(slot.feePaise)}</strong>],
        ]}
      />
      {changeable
        ? <p className="mt-6 text-muted-foreground">{changeRule(clinic)}</p>
        : <p className="mt-6">This session starts in less than {hoursInWords(clinic.changeHours)}, so you can’t change or cancel it online after you pay.</p>}
      {payment === "ready" && (
        <>
          <p role="status" className="mt-1 empty:hidden">{holdExpiresAt && `We are keeping this time for you until ${formatTime(holdExpiresAt)}.`}</p>
          <StepButtons className="mt-7" previous={<PreviousButton disabled={pending} onClick={onPrevious} />}>
            <button type="button" className={`${primaryButton} sm:min-w-44`} disabled={pending} onClick={onPay}>
              {pending ? "Please wait…" : `Pay ${formatFee(slot.feePaise)}`}
            </button>
          </StepButtons>
        </>
      )}
      {payment === "confirmed" && <p role="status" className="mt-6 text-lg font-bold">Paid. Opening your booking…</p>}
    </>
  );
}
