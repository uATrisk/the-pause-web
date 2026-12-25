"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { ClinicMethod, CoordinatorBookingDetailDto } from "@/lib/contracts";
import { dayMonth, indiaToday } from "@/lib/dates";
import { formatFee } from "@/lib/format";
import { tidyNumber } from "@/lib/tidy";
import { recordClinicPayment, removeClinicPayment } from "@/server/actions/coordinator";
import { ActionError, type Failure } from "../ActionError";
import { DateField } from "../DateField";
import { Dialog } from "../Dialog";
import { FieldError } from "../Notice";
import { field, label, outlineButton, primaryButton, quietButton } from "../styles";
import { useAction } from "../useAction";
import { METHOD } from "../words";

/** Money the clinic takes itself, such as cash or UPI at the desk. Nothing is charged here, it is only written down. */
export function ClinicPayment({ booking }: { booking: Pick<CoordinatorBookingDetailDto, "id" | "clinicPayment" | "usualFeePaise"> }) {
  const router = useRouter();
  const { pending, run } = useAction();
  const [open, setOpen] = useState<"add" | "remove" | null>(null);
  const [amount, setAmount] = useState(booking.usualFeePaise ? String(booking.usualFeePaise / 100) : "");
  const [method, setMethod] = useState<ClinicMethod>("cash");
  const [receivedOn, setReceivedOn] = useState(indiaToday);
  const [error, setError] = useState<Failure | null>(null);
  const saved = booking.clinicPayment;

  function show(what: "add" | "remove") {
    setError(null);
    setOpen(what);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const result = await run(() => recordClinicPayment({ bookingId: booking.id, amountPaise: Math.round(tidyNumber(amount) * 100), method, receivedOn }));
    if (!result) return;
    if (!result.ok) return setError(result.error);
    setOpen(null);
    router.refresh();
  }

  async function remove() {
    setError(null);
    const result = await run(() => removeClinicPayment({ id: saved!.id }));
    if (!result) return;
    if (!result.ok) return setError(result.error);
    setOpen(null);
    router.refresh();
  }

  return (
    <>
      {saved ? (
        <p className="flex flex-wrap items-center justify-between gap-x-5">
          <span>{formatFee(saved.amountPaise)} by {METHOD[saved.method].replace(/^[CB](?=[a-z])/, (c) => c.toLowerCase())}, {dayMonth(saved.receivedOn)}</span>
          <button type="button" className={quietButton} onClick={() => show("remove")}>Remove</button>
        </p>
      ) : (
        <button type="button" className={outlineButton} onClick={() => show("add")}>Write down a payment</button>
      )}

      <Dialog open={open === "add"} onClose={() => setOpen(null)} title="Payment at the clinic" busy={pending}>
        <form onSubmit={save} noValidate className="space-y-4">
          <p className="text-muted-foreground">For money the clinic has already received. The patient is not charged.</p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={label} htmlFor="paid-amount">Amount ₹</label>
              <input id="paid-amount" className={field} inputMode="numeric" autoComplete="off" maxLength={10} value={amount} onChange={(e) => setAmount(e.target.value)}
                aria-invalid={Boolean(error?.fields?.amountPaise)} aria-describedby="paid-amount-error" />
            </div>
            <div className="min-w-0">
              <label className={label} htmlFor="paid-on">Received on</label>
              <DateField id="paid-on" max={indiaToday()} value={receivedOn} onChange={setReceivedOn} aria-invalid={Boolean(error?.fields?.receivedOn)} aria-describedby="paid-on-error" />
            </div>
          </div>
          <FieldError id="paid-amount-error">{error?.fields?.amountPaise}</FieldError>
          <FieldError id="paid-on-error">{error?.fields?.receivedOn}</FieldError>
          <div>
            <label className={label} htmlFor="paid-by">Paid by</label>
            <select id="paid-by" className={field} value={method} onChange={(e) => setMethod(e.target.value as ClinicMethod)}>
              {Object.entries(METHOD).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
            </select>
          </div>
          {!error?.fields && <ActionError error={error} />}
          <button className={primaryButton} disabled={pending}>{pending ? "Saving…" : "Save payment"}</button>
        </form>
      </Dialog>

      <Dialog open={open === "remove"} onClose={() => setOpen(null)} title="Remove this payment?" busy={pending}>
        <p>Use this for a mistake. It no longer counts under Money, and the record of changes keeps that it was removed.</p>
        <div className="mt-4 empty:hidden"><ActionError error={error} /></div>
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" className={primaryButton} disabled={pending} onClick={remove}>{pending ? "Removing…" : "Remove payment"}</button>
          <button type="button" className={outlineButton} disabled={pending} onClick={() => setOpen(null)}>Keep it</button>
        </div>
      </Dialog>
    </>
  );
}
