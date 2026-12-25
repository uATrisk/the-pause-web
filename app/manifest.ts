import type { MetadataRoute } from "next";
import { PAPER } from "@/lib/app-name";
import { BOOKING_OPEN } from "@/lib/flags";

/** The Pause on a phone's home screen, opening without the browser around it. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "The Pause",
    short_name: "The Pause",
    description: "Therapy at our clinic in Dwarka, Delhi.",
    lang: "en-IN",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: PAPER,
    theme_color: PAPER,
    icons: [
      { src: "/brand/cobalt-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/cobalt-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/cobalt-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Shown when someone holds the icon.
    shortcuts: BOOKING_OPEN
      ? [{ name: "Book a session", url: "/book" }, { name: "My profile", url: "/account" }]
      : undefined,
  };
}
