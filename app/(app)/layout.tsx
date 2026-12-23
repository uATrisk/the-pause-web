import type { Metadata } from "next";
import localFont from "next/font/local";
import { defaultRobots } from "@/lib/env";
import "./app.css";

const manrope = localFont({
  src: [
    {
      path: "../fonts/Manrope_400Regular.woff",
      weight: "400",
      style: "normal",
    },
    {
      path: "../fonts/Manrope_700Bold.woff",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-manrope",
  display: "swap",
});

const fraunces = localFont({
  src: [
    {
      path: "../fonts/Fraunces_400Regular.woff",
      weight: "400",
      style: "normal",
    },
  ],
  variable: "--font-fraunces",
  display: "swap",
});

export const metadata: Metadata = {
  title: "The Pause — Booking",
  description: "Booking and staff screens for The Pause.",
  robots: defaultRobots,
};

export default function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${manrope.variable} ${fraunces.variable}`}>
      <body>{children}</body>
    </html>
  );
}
