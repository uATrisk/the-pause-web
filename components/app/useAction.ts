"use client";

import { useRef, useState } from "react";
import type { ActionResult } from "@/lib/contracts";

/** Runs one server action at a time, so a double click never sends it twice. */
export function useAction() {
  const [pending, setPending] = useState(false);
  const busy = useRef(false);

  /** Gives null when another run is still going. */
  async function run<T>(work: () => Promise<ActionResult<T>>): Promise<ActionResult<T> | null> {
    if (busy.current) return null;
    busy.current = true;
    setPending(true);
    try {
      return await work();
    } catch {
      return {
        ok: false,
        error: {
          code: "SERVER_ERROR",
          message: "We could not reach The Pause. Check your internet and try again.",
        },
      };
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return { pending, run };
}
