import type { Metadata, Viewport } from "next";
import { preload } from "react-dom";
import { FetchAhead } from "@/components/phone/FetchAhead";
import { PhoneBar } from "@/components/phone/PhoneBar";
import { PhoneSetup } from "@/components/phone/PhoneSetup";
import { WaitScreen } from "@/components/phone/WaitScreen";
import { LoginHint } from "@/components/site/LoginHint";
import { Opening } from "@/components/site/Opening";
import { SectionReveals } from "@/components/site/SectionReveals";
import { SiteModalProvider } from "@/components/site/SiteModalProvider";
import { Stack } from "@/components/site/Stack";
import { SiteSymbols } from "@/components/site/SiteSymbols";
import { appMetadata, PAPER } from "@/lib/app-name";
import { defaultRobots } from "@/lib/env";
import { BOOKING_OPEN } from "@/lib/flags";
import { SITE_URL } from "@/lib/seo";
import { getSiteContent } from "@/server/site-content";
import "./site.css";
import "./pages.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: PAPER,
};

export const metadata: Metadata = {
  ...appMetadata,
  metadataBase: new URL(SITE_URL),
  robots: defaultRobots,
};

export default async function SiteLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { clinic } = await getSiteContent();
  preload("/home/Fraunces_400Regular.woff2", {
    as: "font",
    type: "font/woff2",
    crossOrigin: "anonymous",
  });
  preload("/home/Manrope_400Regular.woff2", {
    as: "font",
    type: "font/woff2",
    crossOrigin: "anonymous",
  });

  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <LoginHint />
        <Opening />
        <SiteModalProvider clinic={clinic}>
          <SiteSymbols />
          <SectionReveals />
          <Stack />
          <PhoneSetup />
          {BOOKING_OPEN && <FetchAhead />}
          {children}
          {BOOKING_OPEN && <PhoneBar place="site" />}
          <WaitScreen />
        </SiteModalProvider>
      </body>
    </html>
  );
}
