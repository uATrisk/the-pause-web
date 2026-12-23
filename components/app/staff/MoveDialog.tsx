"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { CoordinatorBookingDto, CoordinatorSlotDto } from "@/lib/contracts";
import { formatDateTime } from "@/lib/format";
import { rescheduleBookingForPatient } from "@/server/actions/coordinator";
import { ActionError, type Failure } from "../ActionError";
import { Dialog } from "../Dialog";
import { SlotPicker } from "../SlotPicker";
import { primaryButton } from "../styles";
import { useAction } from "../useAction";
import { PLACE } from "../words";

interface Props {
  open: boolean;
  onClose: () => void;
  booking: CoordinatorBookingDto;
  slots: CoordinatorSlotDto[];
  onDone: (message: string) => void;
}

export function MoveDialog(props: Props) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={props.open} onClose={props.onClose} title="Move to another time" busy={busy}>
      <MoveForm {...props} setBusy={setBusy} />
    </Dialog>
  );
}

function MoveForm({ booking, slots, onDone, setBusy }: Props & { setBusy: (busy: boolean) => void }) {
  const router = useRouter();
  const { pending, run } = useAction();
  const [slot, setSlot] = useState<CoordinatorSlotDto | null>(null);
  const [error, setError] = useState<Failure | null>(null);

  async function move() {
    if (!slot) return;
    setError(null);
    setBusy(true);
    const result = await run(() => rescheduleBookingForPatient({ bookingId: booking.id, newSlotId: slot.id }));
    setBusy(false);
    if (!result) return;
    if (result.ok) return onDone(`Moved to ${formatDateTime(result.data.startsAt)}.`);
    setError(result.error);
    if (result.error.code === "SLOT_TAKEN") {
      setSlot(null);
      router.refresh();
    }
  }

  if (slots.length === 0) {
    return (
      <p>
        {booking.therapistName} has no open times for this kind of session ({PLACE[booking.format].toLowerCase()}). Add one under
        Availability first.
      </p>
    );
  }
  return (
    <>
      <p className="mb-5">
        Now: <strong>{formatDateTime(booking.startsAt)}</strong>. Only times with {booking.therapistName},{" "}
        {PLACE[booking.format].toLowerCase()}, are shown.
      </p>
      <SlotPicker slots={slots} value={slot} onChange={setSlot} />
      <div className="mt-6 space-y-4">
        <p role="status">
          {slot
            ? `The session moves to ${formatDateTime(slot.startsAt)}, and the patient gets an email.${booking.meetingUrl ? " You will need to add a new session link." : ""}`
            : "Choose a day and a time."}
        </p>
        <ActionError error={error} wording={{ BOOKING_CLASH: "The patient already has another session at that time. Choose a different one." }} />
        <button type="button" className={primaryButton} disabled={!slot || pending} onClick={move}>
          {pending ? "Moving…" : "Move session"}
        </button>
      </div>
    </>
  );
}
