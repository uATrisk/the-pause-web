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
  title: "Fees — The Pause",
  description: "See what a session costs before you choose a time.",
};

function ToBeConfirmed() {
  return <span className="sp-tbc">To be confirmed</span>;
}

export default function FeesPage() {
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
              <h1>Clear fees, before you book</h1>
              <p className="sp-intro-lead">
                See what a session costs before you choose a time.
              </p>
            </div>
          </section>

          <section className="sp-fees-section" aria-label="Session fees">
            <div className="wrap">
              <table className="sp-table">
                <caption className="sr-only">
                  Session fees at The Pause in Dwarka, Delhi
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Service</th>
                    <th scope="col">Session length</th>
                    <th scope="col">Place</th>
                    <th scope="col">Fee</th>
                  </tr>
                </thead>
                <tbody>
                  {siteContent.services.map((service) => (
                    <tr key={service.slug}>
                      <th scope="row">{service.name}</th>
                      <td data-label="Session length">
                        {service.sessionMinutes.status === "confirmed" ? (
                          formatSessionMinutes(service.sessionMinutes.value)
                        ) : (
                          <ToBeConfirmed />
                        )}
                      </td>
                      <td data-label="Place">{service.place}</td>
                      <td data-label="Fee">
                        {service.feeClinicPaise.status === "confirmed" ? (
                          formatPaiseAsINR(service.feeClinicPaise.value)
                        ) : (
                          <ToBeConfirmed />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="sp-fees-cta">
                <BookButton className="solid">
                  <svg aria-hidden="true">
                    <use href="#calendar" />
                  </svg>
                  Book a session
                </BookButton>
              </div>
            </div>
          </section>

          <section
            className="sp-band-yellow sp-plaster"
            aria-labelledby="good-to-know-title"
          >
            <div className="wrap sp-band-grid">
              <div className="sp-band-lead">
                <h2 id="good-to-know-title">Good to know</h2>
                <figure className="sp-note-tape" aria-hidden="true">
                  <svg viewBox="0 0 100 100">
                    <use href="#cup" filter="url(#pencil)" />
                  </svg>
                  <figcaption>Ask before you book</figcaption>
                </figure>
              </div>
              <dl className="sp-policy-list">
                <div className="sp-policy-item">
                  <dt className="sp-icon-label">
                    <svg
                      className="sketch-icon"
                      aria-hidden="true"
                      viewBox="0 0 100 100"
                    >
                      <use href="#notebook" filter="url(#pencil-fine)" />
                    </svg>
                    How to pay
                  </dt>
                  <dd>
                    {siteContent.policies.paymentMethods.status ===
                    "confirmed" ? (
                      siteContent.policies.paymentMethods.value
                    ) : (
                      <ToBeConfirmed />
                    )}
                  </dd>
                </div>
                <div className="sp-policy-item">
                  <dt className="sp-icon-label">
                    <svg
                      className="sketch-icon"
                      aria-hidden="true"
                      viewBox="0 0 100 100"
                    >
                      <use href="#door" filter="url(#pencil-fine)" />
                    </svg>
                    Changing or cancelling
                  </dt>
                  <dd>
                    {siteContent.policies.cancellationRule.status ===
                    "confirmed" ? (
                      siteContent.policies.cancellationRule.value
                    ) : (
                      <ToBeConfirmed />
                    )}
                  </dd>
                </div>
              </dl>
            </div>
          </section>
        </main>
      </PageFade>
      <SiteFooter />
    </>
  );
}
