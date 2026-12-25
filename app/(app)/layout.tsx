import type { Metadata, Viewport } from "next";
import { preload } from "react-dom";
import { PhoneSetup } from "@/components/phone/PhoneSetup";
import { WaitScreen } from "@/components/phone/WaitScreen";
import { appMetadata, PAPER } from "@/lib/app-name";
import "./app.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: PAPER,
  // On Android a pop-up with a field moves up with the keyboard instead of hiding behind it.
  interactiveWidget: "resizes-content",
};

export const metadata: Metadata = {
  ...appMetadata,
  title: "The Pause · Booking",
  description: "Booking and staff screens for The Pause.",
  // Booking, login, account and staff screens never appear in search, not even after launch.
  robots: { index: false, follow: false },
};

export default function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // The same files as on the public pages, so nobody downloads them twice.
  for (const font of ["Fraunces_400Regular", "Manrope_400Regular", "Manrope_700Bold"]) {
    preload(`/home/${font}.woff2`, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  }
  return (
    <html lang="en">
      <body>
        <PhoneSetup />
        {children}
        <WaitScreen />
      </body>
    </html>
  );
}
