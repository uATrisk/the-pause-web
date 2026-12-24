"use client";

import { useState } from "react";
import { Dialog } from "@/components/app/Dialog";
import { outlineButton } from "@/components/app/styles";
import { InstallSteps } from "./InstallSteps";
import { askToInstall, useInstall } from "./useInstall";

/** On the profile page of a phone that can keep The Pause on its home screen. Gone once it is there. */
export function InstallRow() {
  const way = useInstall();
  const [open, setOpen] = useState(false);
  if (!way) return null;
  return (
    <>
      <button type="button" className={`${outlineButton} w-full sm:hidden`} onClick={() => (way === "ask" ? void askToInstall() : setOpen(true))}>
        Add to home screen
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Keep it close">
        <p className="mb-3">Put The Pause on your home screen, beside your other apps.</p>
        <InstallSteps />
      </Dialog>
    </>
  );
}
