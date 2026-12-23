"use client";

import { useCallback, useEffect, useState } from "react";
import type { SlotDto } from "@/lib/contracts";

type Loaded = { key: string; slots: SlotDto[] | null };

/** Open times for one therapist. `version` asks for a fresh list when it changes. */
export function useSlots(therapist: string, version = 0) {
  const [tries, setTries] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const key = `${therapist} ${version} ${tries}`;

  useEffect(() => {
    const stop = new AbortController();
    fetch(`/api/slots?therapist=${encodeURIComponent(therapist)}`, { signal: stop.signal, cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const body: { slots: SlotDto[] } = await response.json();
        setLoaded({ key, slots: body.slots });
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
