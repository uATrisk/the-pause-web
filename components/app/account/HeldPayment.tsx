"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { openCheckout } from "@/lib/checkout";
import { formatFee, formatTime } from "@/lib/format";
import { confirmPayment, resumePayment } from "@/server/actions/patient";
import { CallClinic } from "../CallClinic";
import { Notice } from "../Notice";
import { primaryButton } from "../styles";
import { useAction } from "../useAction";
import { useNow } from "../useNow";

/** Finishes the payment for a time that is still held, after the booking page was closed. */
export function HeldPayment({ bookingId, holdExpiresAt, amountPaise, now }: {
  bookingId: string;
  holdExpiresAt: string;
  amountPaise: number;
  now: string;
}) {
  const router = useRouter();
  const { pending, run } = useAction();
  const time = useNow(now);
  const [problem, setProblem] = useState("");
  // Money may have moved, so paying again is blocked.
  const [checking, setChecking] = useState(false);

  async function pay() {
    // One run covers the payment window and the check, so nothing can start twice.
    const result = await run(async () => {
      setProblem("");
      const started = await resumePayment({ bookingId });
      if (!started.ok) return started;
      const outcome = await openCheckout(started.data).catch(() => null);
      if (!outcome) setProblem("The payment window did not open and no money was taken. Please try again.");
      else if (outcome.status === "dismissed") setProblem("The payment window was closed, so you have not paid yet. You can try again.");
      else {
        setChecking(true);
        const result = await confirmPayment(outcome.payment).catch(() => null);
        if (result?.ok && result.data.status === "confirmed") router.replace(`/book/confirmed/${bookingId}`);
        else if (result && !result.ok && result.error.code === "SLOT_TAKEN") {
          setProblem(result.error.message);
          router.refresh();
        }
      }
      return started;
    });
    if (!result || result.ok) return;
    setProblem(result.error.code === "SLOT_TAKEN" ? "We could not keep this time any longer. You have not paid." : result.error.message);
    router.refresh();
  }

  if (time >= Date.parse(holdExpiresAt)) return <p>We could not keep this time any longer. If you have not paid, please book again.</p>;
  return (
    <div className="space-y-4">
      <p>We are keeping this time until {formatTime(holdExpiresAt)}. If you have already paid, please don’t pay again. This page changes once the payment is checked.</p>
      {problem && <Notice tone="error">{problem}</Notice>}
      {checking && !problem ? (
        <Notice tone="info">We’re checking your payment. Please don’t pay again. <CallClinic before="Questions? Call us on" /></Notice>
      ) : (
        <button type="button" className={`${primaryButton} max-sm:w-full`} disabled={pending} onClick={() => void pay()}>
          {pending ? "Please wait…" : `Pay ${formatFee(amountPaise)}`}
        </button>
      )}
    </div>
  );
}
