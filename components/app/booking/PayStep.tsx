import { useState } from "react";
import type { SlotDto, TherapistDto } from "@/lib/contracts";
import { formatDate, formatFee, formatPlace, formatTime } from "@/lib/format";
import { CHANGE_CUTOFF_HOURS } from "@/lib/policy";
import { Details } from "../Details";
import { primaryButton } from "../styles";

export function PayStep({ therapist, slot, audioOnly, topic, holdExpiresAt, pending, payment, onPay }: {
  therapist: TherapistDto;
  slot: SlotDto;
  audioOnly: boolean;
  topic: string;
  holdExpiresAt: string | null;
  pending: boolean;
  payment: "ready" | "checking" | "confirmed";
  onPay: () => void;
}) {
  const [now] = useState(() => Date.now());
  const changeable = Date.parse(slot.startsAt) - now >= CHANGE_CUTOFF_HOURS * 3_600_000;
  return (
    <>
      <Details
        items={[
          ["Therapist", therapist.name],
          ["Date", formatDate(slot.startsAt)],
          ["Time", `${formatTime(slot.startsAt)} to ${formatTime(slot.endsAt)}`],
          ["Where", formatPlace({ format: slot.format, audioOnly })],
          ["Topic", topic],
          ["Fee", formatFee(slot.feePaise)],
        ]}
      />
      {changeable
        ? <p className="mt-6 text-muted-foreground">Free to change or cancel until {CHANGE_CUTOFF_HOURS} hours before.</p>
        : <p className="mt-6">This session starts in less than {CHANGE_CUTOFF_HOURS} hours, so you can’t change or cancel it online after you pay.</p>}
      {payment === "ready" && (
        <>
          <p role="status" className="mt-1 empty:hidden">{holdExpiresAt && `We are keeping this time for you until ${formatTime(holdExpiresAt)}.`}</p>
          <button type="button" className={`${primaryButton} mt-6 min-h-13 px-8 text-lg`} disabled={pending} onClick={onPay}>
            {pending ? "Please wait…" : `Pay ${formatFee(slot.feePaise)}`}
          </button>
        </>
      )}
      {payment === "confirmed" && <p role="status" className="mt-6 text-lg font-bold">Paid. Opening your booking…</p>}
    </>
  );
}
