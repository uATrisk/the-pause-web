"use client";

import { firstState, nextState } from "@/lib/booking/machine";
import type { ErrorCode } from "@/lib/contracts";
import { ActionError } from "./ActionError";
import { Empty } from "./Empty";
import { Notice } from "./Notice";
import { PageError } from "./PageError";
import { SlotsError, SlotsLoading } from "./SlotsState";
import { StatusText } from "./StatusText";
import { STATUS } from "./words";
import type { BookingStatus } from "@/lib/contracts";

const nothing = () => {};
const CODES: ErrorCode[] = [
  "SLOT_TAKEN", "FEE_CHANGED", "BOOKING_CLASH", "NOT_SIGNED_IN", "NOT_ALLOWED", "PAYMENT_UNAVAILABLE", "TOO_MANY_REQUESTS", "SERVER_ERROR",
];

export function States() {
  return (
    <main className="mx-auto max-w-3xl space-y-8 px-5 py-10">
      <h1 className="text-4xl">States</h1>
      <div className="flex flex-wrap gap-5">
        {(Object.keys(STATUS) as BookingStatus[]).map((status) => <StatusText key={status} status={status} />)}
      </div>
      <SlotsLoading />
      <SlotsError retry={nothing} />
      <PageError retry={nothing} />
      <Empty sketch="two-chairs" title="No sessions yet">When you book, your sessions show here.</Empty>
      <Empty sketch="notebook" title="No bookings on these days" />
      <Notice tone="success">The link is saved.</Notice>
      <Notice tone="info">We’re checking your payment. Please don’t pay again.</Notice>
      <ActionError error={{ code: "NOT_SIGNED_IN", message: "Please log in to continue." }} />
      {CODES.map((code) => {
        const { problem, step } = nextState(firstState(true), { type: "started", result: { ok: false, error: { code, message: `(server message for ${code})` } } });
        return <Notice key={code} tone="error">Booking, {code}, goes to “{step}”: {problem?.message}</Notice>;
      })}
    </main>
  );
}
