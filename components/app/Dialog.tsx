"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { isSheet, lessMotion, SHEET_OUT_MS, useSheet } from "@/components/phone/useSheet";

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** true while something is being saved, so it cannot be closed halfway. */
  busy?: boolean;
  children: ReactNode;
}

export function Dialog({ open, onClose, title, busy = false, children }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const [leaving, setLeaving] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Someone closes it themselves. On a phone it first slides away. */
  function leave() {
    if (busy || timer.current) return;
    if (!isSheet() || lessMotion()) return onClose();
    setLeaving(true);
    timer.current = setTimeout(() => {
      timer.current = null;
      setLeaving(false);
      onClose();
    }, SHEET_OUT_MS);
  }
  useSheet(dialog, leave, busy);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      element.showModal();
      // The heading takes focus, so a mouse or touch never shows a ring on the close button.
      heading.current?.focus({ preventScroll: true });
    } else if (!open && element.open) {
      element.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className={`${leaving ? "is-closing " : ""}sheet app-dialog m-auto max-h-[92dvh] w-[min(94vw,34rem)] overflow-y-auto app-paper rounded-3xl p-6 text-foreground shadow-[0_24px_96px_#16241f33] sm:p-8`}
      onCancel={(event) => {
        if (!busy && (!isSheet() || lessMotion())) return;
        event.preventDefault();
        leave();
      }}
      // When one pop-up gives way to another, the browser reports the closing late. The new one must stay.
      onClose={() => {
        if (open) onClose();
      }}
    >
      {open && (
        <>
          <div className="mb-5 flex items-start justify-between gap-4">
            <h2 id={titleId} ref={heading} tabIndex={-1} className="pt-1 text-[1.75rem] leading-tight">
              {title}
            </h2>
            <button
              type="button"
              aria-label="Close"
              disabled={busy}
              onClick={leave}
              className="-mt-1 -mr-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full transition-colors duration-200 hover:bg-secondary"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path d="m6 6 12 12M6 18 18 6" />
              </svg>
            </button>
          </div>
          {children}
        </>
      )}
    </dialog>
  );
}
