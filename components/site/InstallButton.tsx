"use client";

import { askToInstall, useInstall } from "@/components/phone/useInstall";
import { useSiteModal } from "./SiteModalProvider";

/** Only where the phone can keep The Pause on its home screen. Gone once it is there. */
export function InstallButton() {
  const install = useInstall();
  const { openInstall } = useSiteModal();
  if (!install) return null;
  return (
    <button type="button" onClick={() => (install === "ask" ? void askToInstall() : openInstall())}>
      Add to home screen
    </button>
  );
}
