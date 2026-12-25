"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import type { PatientBookingDto, SlotDto } from "@/lib/contracts";
import { formatDateTime, formatFee } from "@/lib/format";
import { cancelBooking, rescheduleBooking } from "@/server/actions/patient";
import { ActionError, type Failure } from "../ActionError";
import { CallClinic } from "../CallClinic";
import { Dialog } from "../Dialog";
import { Notice } from "../Notice";
import { SlotPicker } from "../SlotPicker";
import { SlotsError, SlotsLoading } from "../SlotsState";
import { outlineButton, primaryButton } from "../styles";
import { useAction } from "../useAction";
import { useSlots } from "../useSlots";

interface FormProps {
  booking: PatientBookingDto;
  setBusy: (busy: boolean) => void;
  onDone: (message: string) => void;
  onClose: () => void;
}

/** The buttons for one booking. `children` stand before the two that change it. */
export function BookingChanges({ booking, children }: { booking: PatientBookingDto; children?: ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = useState<"move" | "cancel" | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const { canCancel, canReschedule, status } = booking;

  const close = () => setOpen(null);
  const form = {
    booking, setBusy, onClose: close,
    onDone: (text: string) => {
      close();
      setMessage(text);
      router.refresh();
    },
  };
  return (
    <>
      {message && <Notice tone="success">{message}</Notice>}
      {(canCancel || canReschedule || children) && (
        <div className="app-rows flex flex-wrap gap-3">
          {children}
          {canReschedule && <button type="button" className={outlineButton} onClick={() => { setMessage(""); setOpen("move"); }}>Change time</button>}
          {canCancel && (
            <button type="button" className={outlineButton} onClick={() => { setMessage(""); setOpen("cancel"); }}>
              {status === "held" ? "Let this time go" : "Cancel session"}
            </button>
          )}
        </div>
      )}
      <Dialog open={open === "move"} onClose={close} title="Change time" busy={busy}><MoveForm {...form} /></Dialog>
      <Dialog open={open === "cancel"} onClose={close} title={status === "held" ? "Let this time go?" : "Cancel this session?"} busy={busy}><CancelForm {...form} /></Dialog>
    </>
  );
}

export function MoveForm({ booking, setBusy, onDone }: FormProps) {
  const { pending, run } = useAction();
  const { status, slots: all, retry } = useSlots(booking.therapist.slug);
  const [slot, setSlot] = useState<SlotDto | null>(null);
  const [error, setError] = useState<Failure | null>(null);
  const slots = all.filter((s) => s.format === booking.format);

  async function move() {
    if (!slot) return;
    setError(null);
    setBusy(true);
    const result = await run(() => rescheduleBooking({ bookingId: booking.id, newSlotId: slot.id }));
    setBusy(false);
    if (!result) return;
    if (result.ok) return onDone(`Your session is now on ${formatDateTime(result.data.startsAt)}.`);
    setError(result.error);
    if (result.error.code === "SLOT_TAKEN") {
      setSlot(null);
      retry();
    }
  }

  return (
    <>
      <p className="mb-5">Now: <strong>{formatDateTime(booking.startsAt)}</strong>, with {booking.therapist.name}.</p>
      {status === "loading" && <SlotsLoading />}
      {status === "error" && <SlotsError retry={retry} />}
      {status === "ready" && slots.length === 0 && <p><CallClinic before="There are no other open times right now. Call us on" />.</p>}
      {status === "ready" && slots.length > 0 && <SlotPicker slots={slots} value={slot} onChange={setSlot} />}
      <div className="mt-6 space-y-4">
        <ActionError error={error} />
        {status === "ready" && slots.length > 0 && (
          <>
            <p role="status">{slot ? <>Your new time: <strong>{formatDateTime(slot.startsAt)}</strong></> : "Choose a day and a time."}</p>
            <button type="button" className={primaryButton} disabled={!slot || pending} onClick={move}>{pending ? "Changing…" : "Change time"}</button>
          </>
        )}
      </div>
    </>
  );
}

export function CancelForm({ booking, setBusy, onDone, onClose }: FormProps) {
  const { pending, run } = useAction();
  const [error, setError] = useState<Failure | null>(null);
  const paid = booking.payment?.status === "paid" ? formatFee(booking.payment.amountPaise) : null;

  async function cancel() {
    setError(null);
    setBusy(true);
    const result = await run(() => cancelBooking({ bookingId: booking.id }));
    setBusy(false);
    if (!result) return;
    if (!result.ok) return setError(result.error);
    const { refundPaise } = result.data;
    onDone(refundPaise > 0 ? `Cancelled. Your refund of ${formatFee(refundPaise)} has started.` : "Cancelled. You have not been charged.");
  }

  return (
    <>
      <p className="mb-5">
        <strong>{formatDateTime(booking.startsAt)}</strong>, with {booking.therapist.name}.{" "}
        {paid ? `You get ${paid} back, the full fee.` : "You have not paid, so there is nothing to refund."}
      </p>
      <ActionError error={error} />
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" className={primaryButton} disabled={pending} onClick={cancel}>
          {pending ? "Cancelling…" : paid ? `Cancel and refund ${paid}` : "Let it go"}
        </button>
        <button type="button" className={outlineButton} disabled={pending} onClick={onClose}>Keep it</button>
      </div>
    </>
  );
}
