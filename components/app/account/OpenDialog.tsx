"use client";

import { useState, type ReactNode } from "react";
import { Dialog } from "../Dialog";

/** A button that opens a small sheet with whatever stands inside. */
export function OpenDialog({ title, button, className, children }: { title: string; button: ReactNode; className?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="contents">
      <button type="button" aria-haspopup="dialog" className={className} onClick={() => setOpen(true)}>{button}</button>
      <Dialog open={open} onClose={() => setOpen(false)} title={title}>{children}</Dialog>
    </div>
  );
}
