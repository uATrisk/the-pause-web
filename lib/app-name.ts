import type { Metadata } from "next";

/** The paper of every page, as one colour: for the phone's own bars above and below it. */
export const PAPER = "#f7f3eb";

/** On an iPhone's home screen. Android reads app/manifest.ts. */
export const appMetadata: Metadata = {
  applicationName: "The Pause",
  appleWebApp: { capable: true, title: "The Pause", statusBarStyle: "default" },
};
