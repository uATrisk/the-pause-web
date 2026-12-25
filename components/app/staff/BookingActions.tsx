"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { CoordinatorBookingDto, CoordinatorSlotDto } from "@/lib/contracts";
import { recordOutcome } from "@/server/actions/coordinator";
import { Panel } from "../desk/Panel";
import { Notice } from "../Notice";
import { outlineButton } from "../styles";
import { CancelDialog } from "./CancelDialog";
import { MeetingLink } from "./MeetingLink";
import { MoveDialog } from "./MoveDialog";
import { Outcome } from "./Outcome";

export function BookingActions({ booking, openSlots, now }: {
  booking: CoordinatorBookingDto;
  openSlots: CoordinatorSlotDto[];
  now: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState<"move" | "cancel" | null>(null);
  const [message, setMessage] = useState("");

  function done(text: string) {
    setOpen(null);
    setMessage(text);
    router.refresh();
  }

  const { status } = booking;
  const canCancel = status === "confirmed" || status === "held";
  return (
    <div className="grid gap-9 empty:hidden">
      {message && <Notice tone="success">{message}</Notice>}
      {status === "confirmed" && booking.format === "online" && <MeetingLink key={booking.startsAt} booking={booking} />}
      <Outcome
        key={`${booking.startsAt} ${status}`}
        bookingId={booking.id}
        status={status}
        startsAt={booking.startsAt}
        now={now}
        record={recordOutcome}
        onSaved={() => done("Saved.")}
      />
      {canCancel && (
        <Panel id="change" title="Change this booking">
          <div className="flex flex-wrap gap-3 pt-1.5">
            {status === "confirmed" && (
              <button type="button" className={outlineButton} onClick={() => { setMessage(""); setOpen("move"); }}>Move to another time</button>
            )}
            <button type="button" className={outlineButton} onClick={() => { setMessage(""); setOpen("cancel"); }}>Cancel booking</button>
          </div>
        </Panel>
      )}
      <MoveDialog open={open === "move"} onClose={() => setOpen(null)} booking={booking} slots={openSlots} onDone={done} />
      <CancelDialog open={open === "cancel"} onClose={() => setOpen(null)} booking={booking} onDone={done} />
    </div>
  );
}
