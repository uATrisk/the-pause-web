import type { Metadata } from "next";
import Link from "next/link";
import { defaultRobots } from "@/lib/env";

export const metadata: Metadata = {
  title: "Page not found — The Pause",
  robots: defaultRobots,
};

export default function GlobalNotFound() {
  return (
    <html lang="en">
      <body>
        <main>
          <h1>Page not found</h1>
          <p>The page you are looking for does not exist.</p>
          <Link href="/">Return to The Pause</Link>
        </main>
      </body>
    </html>
  );
}
