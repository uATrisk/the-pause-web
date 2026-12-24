"use client";

import { useState } from "react";
import type { SessionFormat, SlotDto, TherapistDto } from "@/lib/contracts";
import { formatDateTime, formatFee } from "@/lib/format";
import { CallClinic } from "../CallClinic";
import { Empty } from "../Empty";
import { SlotPicker } from "../SlotPicker";
import { SlotsError, SlotsLoading } from "../SlotsState";
import { outlineButton, primaryButton } from "../styles";
import { useSlots } from "../useSlots";
import { PLACE } from "../words";
import { Choice } from "./Choice";

export function TimeStep({ therapist, onlineEnabled, version, value, own, onNext, onOtherTherapist }: {
  therapist: TherapistDto;
  onlineEnabled: boolean;
  version: number;
  value: SlotDto | null;
  /** The time this person already holds. The list leaves it out, because it is taken. */
  own: SlotDto | null;
  onNext: (slot: SlotDto) => void;
  onOtherTherapist: () => void;
}) {
  const { status, slots: open, retry } = useSlots(therapist.slug, version);
  const fees = { clinic: therapist.feeClinicPaise, online: therapist.feeOnlinePaise };
  const both = onlineEnabled && fees.clinic !== null && fees.online !== null;
  const [format, setFormat] = useState<SessionFormat | null>(
    value?.format ?? (both ? null : fees.clinic !== null ? "clinic" : "online")
  );
  const [picked, setPicked] = useState<SlotDto | null>(value);

  if (status === "loading") return <SlotsLoading />;
  if (status === "error") return <SlotsError retry={retry} />;

  const all = own && !open.some((s) => s.id === own.id) ? [...open, own].sort((a, b) => a.startsAt.localeCompare(b.startsAt)) : open;
  const slots = all.filter((s) => s.format === format);
  // A time that has gone since it was picked no longer counts.
  const slot = slots.find((s) => s.id === picked?.id) ?? null;

  return (
    <form onSubmit={(event) => { event.preventDefault(); if (slot) onNext(slot); }}>
      {both && (
        <fieldset className="mb-7">
          <legend className="mb-3 text-lg font-bold">At the clinic or online?</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {(["clinic", "online"] as const).map((f) => (
              <Choice key={f} name="format" checked={format === f} onChange={() => setFormat(f)}>
                <span><strong>{PLACE[f]}</strong> <span className="block text-muted-foreground">{formatFee(fees[f]!)}</span></span>
              </Choice>
            ))}
          </div>
        </fieldset>
      )}
      {format && slots.length === 0 && (
        <Empty sketch="clock" title={all.length === 0 ? "No open times right now" : `No ${format === "online" ? "online" : "clinic"} times right now`}>
          <p><CallClinic before="Choose another therapist, or call us on" />.</p>
          <button type="button" className={`${outlineButton} mt-4`} onClick={onOtherTherapist}>Choose another therapist</button>
        </Empty>
      )}
      {format && slots.length > 0 && (
        <>
          <SlotPicker key={format} slots={slots} value={slot} onChange={setPicked} />
          <p role="status" className="mt-6 min-h-6">
            {slot && <>You chose <strong>{formatDateTime(slot.startsAt)}</strong>, {PLACE[slot.format].toLowerCase()}.</>}
          </p>
          <div className="app-stay mt-2 sm:mt-4"><button className={`${primaryButton} max-sm:w-full`} disabled={!slot}>Continue</button></div>
        </>
      )}
    </form>
  );
}
