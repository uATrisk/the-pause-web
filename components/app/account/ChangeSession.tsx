"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import type { PatientBookingDto } from "@/lib/contracts";
import { Dialog } from "../Dialog";
import { LineIcon } from "../LineIcon";
import { outlineButton, primaryButton } from "../styles";
import { CancelForm, MoveForm } from "./BookingChanges";

type Step = "ask" | "move" | "cancel" | "done";
const TITLE: Record<Step, string> = { ask: "Change this session", move: "Change time", cancel: "Cancel this session?", done: "Done" };

/** Changing or cancelling a session without leaving the profile. `children` say until when that is possible. */
export function ChangeSession({ booking, children }: { booking: PatientBookingDto; children: ReactNode }) {
  const router = useRouter();
  const [step, setStep] = useState<Step | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  function close() {
    // The note would vanish with the pop-up on it, so the page is only loaded again now.
    if (step === "done") router.refresh();
    setStep(null);
  }

  const form = { booking, setBusy, onClose: close, onDone: (text: string) => { setMessage(text); setStep("done"); } };
  return (
    <div className="contents">
      <button type="button" aria-haspopup="dialog" className="note-act" onClick={() => setStep("ask")}><LineIcon name="change" />Change</button>
      <Dialog open={step !== null} onClose={close} title={TITLE[step ?? "ask"]} busy={busy}>
        {step === "ask" && (
          <>
            <p className="mb-5">{children}</p>
            <div className="flex flex-wrap gap-3">
              {booking.canReschedule && <button type="button" className={primaryButton} onClick={() => setStep("move")}>Change time</button>}
              {booking.canCancel && <button type="button" className={outlineButton} onClick={() => setStep("cancel")}>Cancel session</button>}
            </div>
          </>
        )}
        {step === "move" && <MoveForm {...form} />}
        {step === "cancel" && <CancelForm {...form} />}
        {step === "done" && (
          <>
            <p role="status" className="text-lg">{message}</p>
            <button type="button" className={`${primaryButton} mt-5`} onClick={close}>Close</button>
          </>
        )}
      </Dialog>
    </div>
  );
}
