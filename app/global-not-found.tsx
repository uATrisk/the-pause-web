import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { PhoneBar } from "@/components/phone/PhoneBar";
import { WaitScreen } from "@/components/phone/WaitScreen";
import { ContactButton } from "@/components/site/ContactButton";
import { LoginHint } from "@/components/site/LoginHint";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteModalProvider } from "@/components/site/SiteModalProvider";
import { SiteSymbols } from "@/components/site/SiteSymbols";
import { PAPER } from "@/lib/app-name";
import { BOOKING_OPEN } from "@/lib/flags";
import { getSiteContent } from "@/server/site-content";
import "./(site)/site.css";
import "./(site)/pages.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: PAPER,
};

export const metadata: Metadata = {
  title: "This page drifted off · The Pause",
  robots: { index: false, follow: false },
};

export default async function GlobalNotFound() {
  const { clinic } = await getSiteContent();
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <LoginHint />
        <SiteModalProvider clinic={clinic}>
          <SiteSymbols />
          <a className="skip" href="#main-content">
            Skip to main content
          </a>
          <SiteHeader className="site-page-header" />
          <main id="main-content" className="site-page">
            <section className="sp-intro sp-lost">
              <div className="wrap">
                <span className="stamp">
                  <svg aria-hidden="true" viewBox="0 0 100 100">
                    <use href="#boat" />
                  </svg>
                </span>
                <h1>Page not found</h1>
                <p className="sp-intro-lead">
                  This page has drifted off. Start again from the homepage, or ask the clinic.
                </p>
                <div className="sp-lost-actions">
                  <Link className="solid" href="/">
                    Go to the homepage
                  </Link>
                  <ContactButton className="outline">Get in touch</ContactButton>
                </div>
              </div>
            </section>
          </main>
          <SiteFooter />
          {BOOKING_OPEN && <PhoneBar place="site" />}
          <WaitScreen />
        </SiteModalProvider>
      </body>
    </html>
  );
}
