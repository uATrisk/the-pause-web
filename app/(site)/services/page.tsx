import type { Metadata } from "next";
import { BookButton } from "@/components/site/BookButton";
import { ContactButton } from "@/components/site/ContactButton";
import { LabelIcon } from "@/components/site/LabelIcon";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { StructuredData } from "@/components/site/StructuredData";
import {
  ONLINE_OPEN,
  formatPaiseAsINR,
  formatSessionMinutes,
  siteContent,
} from "@/content/site";
import { BOOKING_OPEN } from "@/lib/flags";
import { pageMetadata } from "@/lib/seo";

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

export default function ServicesPage() {
  return (
    <>
      <StructuredData page="services" />
      <a className="skip" href="#main-content">
        Skip to main content
      </a>
      <SiteHeader className="site-page-header" />
      <main id="main-content" className="site-page">
        <section className="sp-intro sp-intro-services">
          <div className="wrap">
            <h1>How we can help</h1>
            <p className="sp-intro-lead">
              One-to-one sessions for adults, with a therapist at our clinic in
              Dwarka{ONLINE_OPEN && " or online"}.
            </p>
          </div>
        </section>

        <section className="sp-services-list" aria-label="Sessions">
          <div className="wrap">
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
                          formatSessionMinutes(service.sessionMinutes.value)
                        ) : (
                          <ToBeConfirmed />
                        )}
                      </dd>
                    </div>
                    <div className="sp-fact-row">
                      <dt className="sp-icon-label">
                        <LabelIcon kind="fee" />
                        <span className="sp-label-text">Fee</span>
                      </dt>
                      <dd>
                        {service.feeClinicPaise.status === "confirmed" ? (
                          formatPaiseAsINR(service.feeClinicPaise.value)
                        ) : (
                          <ToBeConfirmed />
                        )}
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
              <figure className="sp-note-pin" aria-hidden="true">
                <svg viewBox="0 0 100 100">
                  <use href="#chair" />
                </svg>
                <figcaption>
                  {ONLINE_OPEN ? "In Dwarka or online" : "In person, in Dwarka"}
                </figcaption>
              </figure>
            </div>
            <div>
              <ol className="sp-steps">
                {NEXT_STEPS.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              <p className="sp-hours-note">
                <LabelIcon kind="evening-availability" />
                <strong>Evening hours:</strong>{" "}
                {siteContent.clinic.eveningHours.status === "confirmed" ? (
                  <span>{siteContent.clinic.eveningHours.value}</span>
                ) : (
                  <ToBeConfirmed />
                )}
              </p>
            </div>
          </div>
        </section>

        <section className="sp-closing">
          <div className="wrap sp-closing-inner">
            <p>Still have a question before your first visit?</p>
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
