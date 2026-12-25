import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";
import { BookButton } from "@/components/site/BookButton";
import { ContactButton } from "@/components/site/ContactButton";
import { LabelIcon } from "@/components/site/LabelIcon";
import { preview } from "@/components/site/pictures";
import { SiteFooter } from "@/components/site/SiteFooter";
import { Scene } from "@/components/site/Scene";
import { SiteHeader } from "@/components/site/SiteHeader";
import { StructuredData } from "@/components/site/StructuredData";
import {
  ONLINE_OPEN,
  formatFeeFrom,
  formatMinutesRange,
} from "@/content/site";
import { BOOKING_OPEN } from "@/lib/flags";
import { pageMetadata } from "@/lib/seo";
import { getSiteContent } from "@/server/site-content";

export const metadata: Metadata = pageMetadata("services");

const NEXT_STEPS = BOOKING_OPEN
  ? [
      "Choose what you need help with, and a therapist.",
      ONLINE_OPEN
        ? "Pick a time that suits you, at the clinic or online."
        : "Pick a time that suits you.",
      "Pay, and your session is confirmed.",
    ]
  : [
      "Message or call the clinic.",
      "Choose a day or evening that suits you.",
      "The clinic confirms your appointment.",
    ];

function ToBeConfirmed() {
  return <span className="sp-tbc">To be confirmed</span>;
}

export default async function ServicesPage() {
  const siteContent = await getSiteContent();
  return (
    <>
      <StructuredData page="services" />
      <a className="skip" href="#main-content">
        Skip to main content
      </a>
      <SiteHeader className="site-page-header" />
      <main id="main-content" className="site-page">
        <section className="sp-intro sp-intro-services sp-scene">
          <div className="wrap">
            <h1>Bring whatever’s weighing on you</h1>
            <p className="sp-intro-lead">
              One-to-one sessions for adults, with a therapist at our clinic in
              Dwarka{ONLINE_OPEN && " or online"}.
            </p>
          </div>
          <Scene name="rest" first />
        </section>

        <section className="sp-services-list" aria-label="Sessions">
          <div className="wrap sp-cards">
            {siteContent.services.map((service, index) => (
              <article
                key={service.slug}
                id={service.slug}
                className={
                  index % 2 === 1
                    ? "sp-service-row sp-service-flip"
                    : "sp-service-row"
                }
              >
                <div className="sp-service-copy">
                  <h2>{service.name}</h2>
                  <p className="sp-service-desc">{service.description}</p>
                  <dl className="sp-facts">
                    <div className="sp-fact-row sp-fact-row-wrap">
                      <dt className="sp-icon-label">
                        <LabelIcon kind="where" />
                        <span className="sp-label-text">Where</span>
                      </dt>
                      <dd>{service.place}</dd>
                    </div>
                    <div className="sp-fact-row">
                      <dt className="sp-icon-label">
                        <LabelIcon kind="session-length" />
                        <span className="sp-label-text">Session length</span>
                      </dt>
                      <dd>
                        {service.sessionMinutes.status === "confirmed" ? (
                          formatMinutesRange(service.sessionMinutes.value)
                        ) : (
                          <ToBeConfirmed />
                        )}
                      </dd>
                    </div>
                    <div className="sp-fact-row sp-fact-row-wrap">
                      <dt className="sp-icon-label">
                        <LabelIcon kind="fee" />
                        <span className="sp-label-text">Fee</span>
                      </dt>
                      <dd>
                        {service.feePaise.status === "confirmed" ? formatFeeFrom(service.feePaise.value) : "Depends on the therapist"}
                        {" "}
                        <Link className="sp-fee-more" href="/fees">See the fees</Link>
                      </dd>
                    </div>
                  </dl>
                  <BookButton className="solid">
                    <svg aria-hidden="true">
                      <use href="#calendar" />
                    </svg>
                    Book a session
                  </BookButton>
                </div>
                <div className="sp-service-media">
                  <div
                    className={`sp-frame sp-frame-${service.artwork.frame}`}
                  >
                    <img
                      src={service.artwork.src}
                      srcSet={service.artwork.srcSet}
                      sizes={service.artwork.sizes}
                      width={service.artwork.width}
                      height={service.artwork.height}
                      alt={service.artwork.alt}
                      className="soft"
                      style={{ "--preview": preview(service.artwork.frame) } as CSSProperties}
                    />
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section
          className="sp-band-yellow"
          aria-labelledby="next-steps-title"
        >
          <div className="wrap sp-band-grid">
            <div className="sp-band-lead">
              <h2 id="next-steps-title">What happens next</h2>
              <img className="sp-ink" src="/ink/untangling.webp" srcSet="/ink/untangling-720.webp 720w, /ink/untangling.webp 960w" sizes="(max-width: 760px) 320px, 480px" alt="" width={960} height={456} loading="lazy" decoding="async" />
            </div>
            <div>
              <ol className="sp-steps">
                {NEXT_STEPS.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              <p className="sp-hours-note">
                <LabelIcon kind="evening-availability" />
                <strong>{siteContent.clinic.eveningHours.status === "confirmed" ? "Open:" : "Evening hours:"}</strong>{" "}
                {siteContent.clinic.eveningHours.status === "confirmed" ? (
                  <span>{siteContent.clinic.eveningHours.value}</span>
                ) : (
                  <ToBeConfirmed />
                )}
              </p>
            </div>
          </div>
        </section>

        <section className="sp-closing sp-closing-blue">
          <div className="wrap sp-closing-inner">
            <img className="sp-ink" src="/ink/choosing.webp" alt="" width={960} height={804} loading="lazy" decoding="async" />
            <p>Still wondering about something?</p>
            <ContactButton className="solid">
              <svg aria-hidden="true">
                <use href="#chat" />
              </svg>
              Get in touch
            </ContactButton>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
