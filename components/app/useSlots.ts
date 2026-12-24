"use client";

import { useCallback, useEffect, useState } from "react";
import type { SlotDto } from "@/lib/contracts";

type Loaded = { key: string; slots: SlotDto[] | null };

/** Long enough to read about a therapist and go on, short enough that the times are still right. */
const WARM_MS = 20_000;
let warm: { therapist: string; at: number; slots: Promise<SlotDto[]> } | null = null;

async function load(therapist: string, signal?: AbortSignal): Promise<SlotDto[]> {
  const response = await fetch(`/api/slots?therapist=${encodeURIComponent(therapist)}`, { signal, cache: "no-store" });
  if (!response.ok) throw new Error();
  return ((await response.json()) as { slots: SlotDto[] }).slots;
}

/** Asks for a therapist's times as soon as they are chosen, so the next step opens with them. */
export function warmSlots(therapist: string) {
  const slots = load(therapist);
  slots.catch(() => {}); // The step itself asks again, and says so when it fails.
  warm = { therapist, at: Date.now(), slots };
}

/** Used once, so going back and forth, or a time that was just taken, always asks the server again. */
function takeWarm(therapist: string) {
  const found = warm;
  warm = null;
  return found?.therapist === therapist && Date.now() - found.at < WARM_MS ? found.slots : null;
}

/** Open times for one therapist. `version` asks for a fresh list when it changes. */
export function useSlots(therapist: string, version = 0) {
  const [tries, setTries] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const key = `${therapist} ${version} ${tries}`;

  useEffect(() => {
    const stop = new AbortController();
    const early = takeWarm(therapist);
    (early ? early.catch(() => load(therapist, stop.signal)) : load(therapist, stop.signal))
      .then((slots) => {
        if (!stop.signal.aborted) setLoaded({ key, slots });
      })
      .catch(() => {
        if (!stop.signal.aborted) setLoaded({ key, slots: null });
      });
    return () => stop.abort();
  }, [therapist, key]);

  const retry = useCallback(() => setTries((n) => n + 1), []);
  const current = loaded?.key === key ? loaded : null;
  return {
    status: !current ? ("loading" as const) : current.slots ? ("ready" as const) : ("error" as const),
    slots: current?.slots ?? [],
    retry,
  };
}
