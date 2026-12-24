import type { Metadata, Viewport } from "next";
import { preload } from "react-dom";
import { LoginHint } from "@/components/site/LoginHint";
import { Opening } from "@/components/site/Opening";
import { SectionReveals } from "@/components/site/SectionReveals";
import { SiteModalProvider } from "@/components/site/SiteModalProvider";
import { SiteSymbols } from "@/components/site/SiteSymbols";
import { defaultRobots } from "@/lib/env";
import { SITE_URL } from "@/lib/seo";
import "./site.css";
import "./pages.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#c5d9e8",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  robots: defaultRobots,
};

export default function SiteLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  preload("/home/Fraunces_400Regular.woff", {
    as: "font",
    type: "font/woff",
    crossOrigin: "anonymous",
  });
  preload("/home/Manrope_400Regular.woff", {
    as: "font",
    type: "font/woff",
    crossOrigin: "anonymous",
  });

  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <LoginHint />
        <Opening />
        <SiteModalProvider>
          <SiteSymbols />
          <SectionReveals />
          {children}
        </SiteModalProvider>
      </body>
    </html>
  );
}
