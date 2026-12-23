import type { Metadata } from "next";
import { defaultRobots } from "@/lib/env";

export const metadata: Metadata = {
  title: "The Pause",
  description: "Mental health clinic in Dwarka, Delhi.",
  robots: defaultRobots,
};

export default function SiteLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
