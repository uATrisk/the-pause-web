import type { Metadata } from "next";
import { BookButton } from "@/components/site/BookButton";
import { ContactButton } from "@/components/site/ContactButton";
import { LabelIcon } from "@/components/site/LabelIcon";
import { SiteFooter } from "@/components/site/SiteFooter";
import { Scene } from "@/components/site/Scene";
import { SiteHeader } from "@/components/site/SiteHeader";
import { StructuredData } from "@/components/site/StructuredData";
import {
  formatFeeRange,
  formatMinutesRange,
  formatSessionMinutes,
  formatTherapistFees,
  therapistPlace,
  type SiteContent,
} from "@/content/site";
import { pageMetadata } from "@/lib/seo";
import { getSiteContent } from "@/server/site-content";

export const metadata: Metadata = pageMetadata("fees");

/** One row for each real therapist. Until there is one, a row for each service. */
function feeRows({ team, services }: SiteContent) {
  const own = team.flatMap((t) =>
    !t.isTest && t.fees.status === "confirmed" && t.sessionMinutes.status === "confirmed"
      ? [
          {
            key: t.slug,
            name: t.name,
            minutes: formatSessionMinutes(t.sessionMinutes.value),
            place: therapistPlace(t.fees.value),
            fee: formatTherapistFees(t.fees.value),
          },
        ]
      : []
  );
  if (own.length > 0) return own;
  return services.map((s) => ({
    key: s.slug,
    name: s.name,
    minutes: s.sessionMinutes.status === "confirmed" ? formatMinutesRange(s.sessionMinutes.value) : null,
    place: s.place,
    fee: s.feePaise.status === "confirmed" ? formatFeeRange(s.feePaise.value) : null,
  }));
}

function ToBeConfirmed() {
  return <span className="sp-tbc">To be confirmed</span>;
}

export default async function FeesPage() {
  const siteContent = await getSiteContent();
  const rows = feeRows(siteContent);
  const perTherapist = siteContent.team[0]?.fees.status === "confirmed" && !siteContent.team[0].isTest;
  return (
    <>
      <StructuredData page="fees" />
      <a className="skip" href="#main-content">
        Skip to main content
      </a>
      <SiteHeader className="site-page-header" />
      <main id="main-content" className="site-page">
        <section className="sp-intro sp-intro-fees sp-scene">
          <div className="wrap">
            <h1>The fee first, then the talking</h1>
            <p className="sp-intro-lead">See what a session costs before you choose a time.</p>
          </div>
          <Scene name="poppies" first />
        </section>

        <section className="sp-fees-section" aria-label="Session fees">
          <div className="wrap">
            <table className="sp-table">
              <caption className="sr-only">
                Session fees at The Pause in Dwarka, Delhi
              </caption>
              <thead>
                <tr>
                  <th scope="col">{perTherapist ? "Therapist" : "Service"}</th>
                  <th scope="col">Session length</th>
                  <th scope="col">Where</th>
                  <th scope="col">Fee</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.key}>
                    <th scope="row">{row.name}</th>
                    <td data-label="Session length">{row.minutes ?? <ToBeConfirmed />}</td>
                    <td data-label="Where">{row.place}</td>
                    <td data-label="Fee">{row.fee ?? <ToBeConfirmed />}</td>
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
              <img className="sp-ink sp-ink-small" src="/ink/receipt.svg" alt="" width={200} height={200} loading="lazy" decoding="async" />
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

        <section className="sp-closing sp-closing-blue">
          <div className="wrap sp-closing-inner">
            <img className="sp-ink" src="/ink/sofa.webp" alt="" width={960} height={498} loading="lazy" decoding="async" />
            <p>Something about the fees on your mind?</p>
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
