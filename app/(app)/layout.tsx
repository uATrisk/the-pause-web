import type { Metadata } from "next";
import localFont from "next/font/local";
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
  // Booking, login, account and staff screens never appear in search, not even after launch.
  robots: { index: false, follow: false },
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
