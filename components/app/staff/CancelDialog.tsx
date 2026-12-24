"use client";

import { useState } from "react";
import type { CoordinatorBookingDto } from "@/lib/contracts";
import { formatFee } from "@/lib/format";
import { cancelBookingForPatient } from "@/server/actions/coordinator";
import { ActionError, type Failure } from "../ActionError";
import { Dialog } from "../Dialog";
import { dangerButton, outlineButton } from "../styles";
import { useAction } from "../useAction";

interface Props {
  open: boolean;
  onClose: () => void;
  booking: CoordinatorBookingDto;
  onDone: (message: string) => void;
}

export function CancelDialog(props: Props) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={props.open} onClose={props.onClose} title="Cancel this booking?" busy={busy}>
      <CancelForm {...props} setBusy={setBusy} />
    </Dialog>
  );
}

function CancelForm({ booking, onClose, onDone, setBusy }: Props & { setBusy: (busy: boolean) => void }) {
  const { pending, run } = useAction();
  const paid = booking.payment?.status === "paid" ? formatFee(booking.payment.amountPaise) : null;
  const [refund, setRefund] = useState<boolean | null>(paid ? null : false);
  const [error, setError] = useState<Failure | null>(null);

  async function cancel() {
    if (refund === null) return;
    setError(null);
    setBusy(true);
    const result = await run(() => cancelBookingForPatient({ bookingId: booking.id, refund }));
    setBusy(false);
    if (!result) return;
    if (!result.ok) return setError(result.error);
    const { refundPaise } = result.data;
    onDone(refundPaise > 0 ? `Cancelled. The refund of ${formatFee(refundPaise)} has started.` : "Cancelled. No money was returned.");
  }

  const choice = "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-[#7d8fa0] bg-white px-4 py-2 font-bold transition-colors duration-200 hover:bg-[#f3f8fc] has-checked:border-primary has-checked:bg-[#e6f1fa]";
  return (
    <>
      {paid ? (
        <fieldset className="space-y-2">
          <legend className="mb-2">{booking.patientName} paid {paid}. Should they get it back?</legend>
          <label className={choice}>
            <input type="radio" name="refund" className="size-5 accent-primary" checked={refund === true} onChange={() => setRefund(true)} />
            Yes, refund {paid}
          </label>
          <label className={choice}>
            <input type="radio" name="refund" className="size-5 accent-primary" checked={refund === false} onChange={() => setRefund(false)} />
            No refund
          </label>
        </fieldset>
      ) : (
        <p>No money has been paid for this booking.</p>
      )}
      <p role="status" className="my-5">
        {refund === null
          ? "Choose one to continue."
          : `The time opens for other patients.${paid ? (refund ? ` ${paid} goes back to the patient.` : ` The clinic keeps ${paid}.`) : ""} This cannot be undone.`}
      </p>
      <ActionError error={error} />
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" className={dangerButton} disabled={refund === null || pending} onClick={cancel}>
          {pending ? "Cancelling…" : !paid || refund === null ? "Cancel booking" : refund ? `Cancel and refund ${paid}` : "Cancel without refund"}
        </button>
        <button type="button" className={outlineButton} disabled={pending} onClick={onClose}>Keep booking</button>
      </div>
    </>
  );
}
