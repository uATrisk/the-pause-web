import type { Metadata } from "next";

/** The paper of every page, as one colour: for the phone's own bars above and below it. The style sheets have the same. */
export const PAPER = "#f7f3eb";
/** The blue wall at the top of the homepage. */
export const WALL = "#c4e1f9";
/** The plain page of the admin and the therapists: desk.css. */
export const DESK = "#f4f6f8";

/** On an iPhone's home screen. Android reads app/manifest.ts. */
export const appMetadata: Metadata = {
  applicationName: "The Pause",
  appleWebApp: { capable: true, title: "The Pause", statusBarStyle: "default" },
};
