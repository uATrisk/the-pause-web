import type { Metadata } from "next";
import { BookButton } from "@/components/site/BookButton";
import { PageFade } from "@/components/site/PageFade";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import {
  formatPaiseAsINR,
  formatSessionMinutes,
  siteContent,
} from "@/content/site";

export const metadata: Metadata = {
  title: "Services — The Pause",
  description:
    "One-to-one sessions for adults, with a therapist at our clinic in Dwarka.",
};

function ToBeConfirmed() {
  return <span className="sp-tbc">To be confirmed</span>;
}

export default function ServicesPage() {
  return (
    <>
      <a className="skip" href="#main-content">
        Skip to main content
      </a>
      <SiteHeader className="site-page-header" />
      <PageFade>
        <main id="main-content" className="site-page">
          <section className="sp-intro">
            <div className="wrap">
              <h1>How we can help</h1>
              <p className="sp-intro-lead">
                One-to-one sessions for adults, with a therapist at our clinic in
                Dwarka.
              </p>
            </div>
          </section>

          <section className="sp-services-list" aria-label="Sessions">
            <div className="wrap">
              {siteContent.services.map((service, index) => (
                <article
                  key={service.slug}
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
                      <div className="sp-fact-row">
                        <dt className="sp-icon-label">
                          <svg
                            className="sketch-icon"
                            aria-hidden="true"
                            viewBox="0 0 100 100"
                          >
                            <use href="#window" filter="url(#pencil-fine)" />
                          </svg>
                          Where
                        </dt>
                        <dd>{service.place}</dd>
                      </div>
                      <div className="sp-fact-row">
                        <dt className="sp-icon-label">
                          <svg
                            className="sketch-icon"
                            aria-hidden="true"
                            viewBox="0 0 100 100"
                          >
                            <use href="#cup" filter="url(#pencil-fine)" />
                          </svg>
                          Session length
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
                          <svg
                            className="sketch-icon"
                            aria-hidden="true"
                            viewBox="0 0 100 100"
                          >
                            <use
                              href={index === 0 ? "#plant" : "#lamp"}
                              filter="url(#pencil-fine)"
                            />
                          </svg>
                          Fee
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
            className="sp-band-yellow sp-plaster"
            aria-labelledby="next-steps-title"
          >
            <div className="wrap sp-band-grid">
              <div className="sp-band-lead">
                <h2 id="next-steps-title">What happens next</h2>
                <figure className="sp-note-pin" aria-hidden="true">
                  <svg viewBox="0 0 100 100">
                    <use href="#chair" filter="url(#pencil)" />
                  </svg>
                  <figcaption>In person, in Dwarka</figcaption>
                </figure>
              </div>
              <div>
                <ol className="sp-steps">
                  <li>Message or call the clinic.</li>
                  <li>Choose a day or evening that suits you.</li>
                  <li>The clinic confirms your appointment.</li>
                </ol>
                <p className="sp-hours-note">
                  <svg
                    className="sketch-icon"
                    aria-hidden="true"
                    viewBox="0 0 100 100"
                  >
                    <use href="#moon" filter="url(#pencil-fine)" />
                  </svg>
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
        </main>
      </PageFade>
      <SiteFooter />
    </>
  );
}
