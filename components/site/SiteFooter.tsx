import Link from "next/link";
import { getSiteContent } from "@/server/site-content";
import { BookButton } from "./BookButton";
import { ContactButton } from "./ContactButton";
import { InstallButton } from "./InstallButton";
import { LabelIcon } from "./LabelIcon";
import { Logo } from "./Logo";

export async function SiteFooter() {
  const { clinic } = await getSiteContent();
  return (
    <footer>
      <div className="wrap">
        <div>
          <Link className="logo" href="/">
            <Logo tone="on-navy" />
          </Link>
          <p>Center for Mental Health &amp; Psychological Care</p>
          <div className="footer-location">
            <LabelIcon kind="location" />
            <div>
              <p className="footer-address">{clinic.streetAddress}</p>
              <a
                className="maps-link"
                href={clinic.mapsHref}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open in Google Maps
              </a>
            </div>
          </div>
        </div>
        <a href={clinic.phoneHref}>{clinic.phoneDisplay}</a>
        <BookButton className="contact">Book a session</BookButton>
      </div>
      <div className="wrap footer-meta">
        <nav className="footer-links" aria-label="Footer navigation">
          <Link href="/">Home</Link>
          <Link href="/services">Services</Link>
          <Link href="/team">Our team</Link>
          <Link href="/fees">Fees</Link>
          <Link href="/#clinic">Our clinic</Link>
          <Link href="/#faq">FAQs</Link>
          {/* On phones only: a laptop has it in the header. */}
          <ContactButton />
          <InstallButton />
        </nav>
        <p className="footer-safety">
          The Pause is not an emergency service. If you or someone else is in
          danger, call <a href="tel:112">112</a>. For free mental health support
          at any hour, call Tele MANAS on <a href="tel:14416">14416</a>.
        </p>
      </div>
    </footer>
  );
}
