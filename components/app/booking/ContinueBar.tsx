"use client";

import { useEffect, useRef } from "react";
import { primaryButton } from "../styles";

/**
 * The button under a list of choices. On a phone it floats at the bottom, but only once something is
 * chosen: before that it would only cover choices the person still has to see.
 */
export function ContinueBar({ ready, className }: { ready: boolean; className: string }) {
  const bar = useRef<HTMLDivElement>(null);
  const wasReady = useRef(ready);

  useEffect(() => {
    const appeared = ready && !wasReady.current;
    wasReady.current = ready;
    if (!appeared) return;
    // It may appear right on top of the choice that was just tapped.
    const chosen = [...(bar.current?.closest("form")?.querySelectorAll("input:checked") ?? [])].at(-1);
    chosen?.closest("label")?.scrollIntoView({
      block: "nearest",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  }, [ready]);

  return (
    <div ref={bar} data-floats={ready || undefined} className={`app-stay ${className}`}>
      <button className={`${primaryButton} max-sm:w-full`} disabled={!ready}>Continue</button>
    </div>
  );
}
