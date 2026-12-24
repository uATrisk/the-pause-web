import type { SlotDto, TherapistDto } from "@/lib/contracts";
import { formatDate, formatFee, formatTime } from "@/lib/format";
import { CHANGE_CUTOFF_HOURS, HOLD_MINUTES } from "@/lib/policy";
import { Details } from "../Details";
import { primaryButton } from "../styles";
import { PLACE } from "../words";

export function PayStep({ therapist, slot, topic, holdExpiresAt, pending, payment, onPay }: {
  therapist: TherapistDto;
  slot: SlotDto;
  topic: string;
  holdExpiresAt: string | null;
  pending: boolean;
  payment: "ready" | "checking" | "confirmed";
  onPay: () => void;
}) {
  return (
    <>
      <Details
        items={[
          ["Therapist", therapist.name],
          ["Date", formatDate(slot.startsAt)],
          ["Time", `${formatTime(slot.startsAt)} to ${formatTime(slot.endsAt)}, India time`],
          ["Where", PLACE[slot.format]],
          ["You chose", topic],
          ["Fee", formatFee(slot.feePaise)],
        ]}
      />
      <p className="mt-6">
        You can change or cancel for free until {CHANGE_CUTOFF_HOURS} hours before your session. After that, please call the clinic.
      </p>
      {payment === "ready" && (
        <>
          <p role="status" className="mt-3 text-muted-foreground">
            {holdExpiresAt
              ? `We are keeping this time for you until ${formatTime(holdExpiresAt)}.`
              : `When you press pay, we keep this time for you for ${HOLD_MINUTES} minutes.`}
          </p>
          <button type="button" className={`${primaryButton} mt-6 min-h-13 px-8 text-lg max-sm:w-full`} disabled={pending} onClick={onPay}>
            {pending ? "Please wait…" : `Pay ${formatFee(slot.feePaise)}`}
          </button>
        </>
      )}
      {payment === "confirmed" && <p role="status" className="mt-6 text-lg font-bold">Paid. Opening your booking…</p>}
    </>
  );
}
