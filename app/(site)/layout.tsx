import type { Metadata, Viewport } from "next";
import { preload } from "react-dom";
import { SectionReveals } from "@/components/site/SectionReveals";
import { SiteModalProvider } from "@/components/site/SiteModalProvider";
import { SiteSymbols } from "@/components/site/SiteSymbols";
import { defaultRobots } from "@/lib/env";
import "./site.css";
import "./pages.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#c5d9e8",
};

export const metadata: Metadata = {
  title: "The Pause — Mental Health & Psychological Care",
  description:
    "Find a place to talk at The Pause. Explore what’s on your mind, see the clinic, or get in touch to arrange a first session.",
  icons: {
    icon: "/home/mark.svg",
  },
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
    <html lang="en">
      <body>
        <SiteModalProvider>
          <SiteSymbols />
          <SectionReveals />
          {children}
        </SiteModalProvider>
      </body>
    </html>
  );
}
