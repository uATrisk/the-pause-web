"use client";

import { useState } from "react";
import { RowArrow } from "@/components/app/account/DayRow";
import { Dialog } from "@/components/app/Dialog";
import { LineIcon } from "@/components/app/LineIcon";
import { InstallSteps } from "./InstallSteps";
import { askToInstall, useInstall } from "./useInstall";

/** A row in the list on the profile page of a phone that can keep The Pause on its home screen. Gone once it is there. */
export function InstallRow() {
  const way = useInstall();
  const [open, setOpen] = useState(false);
  if (!way) return null;
  return (
    <li className="min-[761px]:hidden!">
      <button type="button" onClick={() => (way === "ask" ? void askToInstall() : setOpen(true))}>
        <LineIcon name="keep" />Add to home screen<RowArrow />
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Keep it close">
        <p className="mb-3">Put The Pause on your home screen, beside your other apps.</p>
        <InstallSteps />
      </Dialog>
    </li>
  );
}
