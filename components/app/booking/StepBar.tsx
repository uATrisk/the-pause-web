"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { outlineButton, primaryButton } from "../styles";

/** One step back. It never sends the form it stands in. */
export function PreviousButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return <button type="button" className={`${outlineButton} max-sm:bg-white sm:min-w-36`} disabled={disabled} onClick={onClick}>Previous</button>;
}

/** Previous and the button that goes on, side by side at the end of every step. */
export function StepButtons({ previous, children, className = "" }: { previous?: ReactNode; children: ReactNode; className?: string }) {
  return <div className={`flex gap-3 ${className}`}>{previous}{children}</div>;
}

/**
 * The buttons under a list of choices. On a phone they float at the bottom, but only once something is
 * chosen: before that they would only cover choices the person still has to see.
 * Next always answers. Without a choice it says what is missing.
 */
export function StepBar({ ready, missing, onPrevious, className }: {
  ready: boolean;
  /** Said when someone goes on without choosing. */
  missing: string;
  onPrevious?: () => void;
  className: string;
}) {
  const bar = useRef<HTMLDivElement>(null);
  const wasReady = useRef(ready);
  const [asked, setAsked] = useState(false);

  useEffect(() => {
    const appeared = ready && !wasReady.current;
    wasReady.current = ready;
    if (!appeared) return;
    // It may appear right on top of the choice that was just tapped.
    const chosen = [...(bar.current?.closest("form")?.querySelectorAll("input:checked") ?? [])].at(-1);
    (chosen?.closest("[data-choice]") ?? chosen?.closest("label"))?.scrollIntoView({
      block: "nearest",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  }, [ready]);

  return (
    <div ref={bar} data-floats={ready || undefined} className={`app-stay ${className}`}>
      <p role="alert" className="mb-3 font-bold text-destructive empty:hidden">{asked && !ready ? missing : null}</p>
      <StepButtons previous={onPrevious && <PreviousButton onClick={onPrevious} />}>
        <button
          className={`${primaryButton} sm:min-w-36`}
          onClick={(event) => {
            if (ready) return;
            event.preventDefault();
            setAsked(true);
          }}
        >
          Next
        </button>
      </StepButtons>
    </div>
  );
}
