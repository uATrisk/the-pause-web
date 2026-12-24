"use client";

import { useState } from "react";
import type { UserRole } from "@/lib/contracts";
import { Dialog } from "./Dialog";
import { PendingLink } from "./PendingLink";
import { AREA, HOME } from "./words";

/** For the admin's login, which opens more than one area. It also says which one is open now. */
export function AreaSwitch({ areas, current }: { areas: UserRole[]; current: UserRole }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`${AREA[current].name} area. Change area`}
        onClick={() => setOpen(true)}
        className="flex min-h-11 cursor-pointer items-center gap-1 font-bold hover:text-accent"
      >
        {AREA[current].name}
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m6 9.5 6 6 6-6" />
        </svg>
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Open an area">
        <ul className="space-y-3">
          {areas.map((area) => (
            <li key={area}>
              <PendingLink
                href={HOME[area]}
                aria-current={area === current ? "true" : undefined}
                onClick={() => { if (area === current) setOpen(false); }}
                className="relative block rounded-2xl border border-[#7d8fa0] bg-white px-4 py-3 transition-colors duration-200 hover:bg-[#f3f8fc] aria-current:border-primary aria-current:bg-[#e6f1fa] aria-current:shadow-[inset_0_0_0_1px_var(--primary)]"
              >
                <span className="font-heading text-xl tracking-[-0.04em]">{AREA[area].name}</span>
                <span className="block text-muted-foreground">{AREA[area].about}</span>
              </PendingLink>
            </li>
          ))}
        </ul>
      </Dialog>
    </>
  );
}
