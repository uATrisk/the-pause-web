"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

let scheduleChanged = false;

/**
 * Called after an outcome is saved. The session page must not reload itself,
 * because every load of the private answers is recorded as a view.
 */
export function markScheduleChanged() {
  scheduleChanged = true;
}

/** Loads the schedule again when the browser's Back button shows an old copy. */
export function RefreshOnReturn() {
  const router = useRouter();
  useEffect(() => {
    if (!scheduleChanged) return;
    scheduleChanged = false;
    router.refresh();
  }, [router]);
  return null;
}
