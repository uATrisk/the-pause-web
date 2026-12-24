import type { Metadata } from "next";
import { BookButton } from "@/components/site/BookButton";
import { ContactButton } from "@/components/site/ContactButton";
import { LabelIcon } from "@/components/site/LabelIcon";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { StructuredData } from "@/components/site/StructuredData";
import {
  formatPaiseAsINR,
  formatSessionMinutes,
  siteContent,
} from "@/content/site";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("fees");

function ToBeConfirmed() {
  return <span className="sp-tbc">To be confirmed</span>;
}

export default function FeesPage() {
  return (
    <>
      <StructuredData page="fees" />
      <a className="skip" href="#main-content">
        Skip to main content
      </a>
      <SiteHeader className="site-page-header" />
      <main id="main-content" className="site-page">
        <section className="sp-intro sp-intro-fees">
          <div className="wrap sp-intro-fees-grid">
            <div>
              <h1>Clear fees, before you book</h1>
              <p className="sp-intro-lead">
                See what a session costs before you choose a time.
              </p>
            </div>
            <div className="sp-intro-art sp-intro-art-fees" aria-hidden="true">
              <div className="sp-frame sp-frame-intro-sun">
                <img
                  src="/home/sun.webp"
                  srcSet="/home/sun-480.webp 480w, /home/sun.webp 700w"
                  sizes="88vw"
                  width={700}
                  height={525}
                  alt=""
                />
              </div>
            </div>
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
                  <th scope="col">Where</th>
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
                    <td data-label="Where">{service.place}</td>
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
          className="sp-band-yellow"
          aria-labelledby="good-to-know-title"
        >
          <div className="wrap sp-band-grid sp-band-grid-center">
            <div className="sp-band-lead">
              <h2 id="good-to-know-title">Good to know</h2>
            </div>
            <dl className="sp-policy-list">
              <div className="sp-policy-item">
                <dt className="sp-icon-label">
                  <LabelIcon kind="how-to-pay" />
                  <span className="sp-label-text">How to pay</span>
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
                  <LabelIcon kind="cancellation" />
                  <span className="sp-label-text">Changing or cancelling</span>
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

        <section className="sp-closing">
          <div className="wrap sp-closing-inner">
            <p>Questions about fees before you book?</p>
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
