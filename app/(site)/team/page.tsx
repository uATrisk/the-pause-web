import type { Metadata } from "next";
import { ContactButton } from "@/components/site/ContactButton";
import { LabelIcon } from "@/components/site/LabelIcon";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { StructuredData } from "@/components/site/StructuredData";
import { formatPaiseAsINR, siteContent } from "@/content/site";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("team");

function ToBeConfirmed() {
  return <span className="sp-tbc">To be confirmed</span>;
}

export default function TeamPage() {
  return (
    <>
      <StructuredData page="team" />
      <a className="skip" href="#main-content">
        Skip to main content
      </a>
      <SiteHeader className="site-page-header" />
      <main id="main-content" className="site-page">
        <section className="sp-intro sp-intro-team">
          <div className="wrap sp-intro-team-grid">
            <div>
              <h1>Who you’ll talk to</h1>
              <p className="sp-intro-lead">
                Read about each therapist and choose the person you’d like to
                see.
              </p>
            </div>
            <div className="sp-intro-art sp-intro-art-team" aria-hidden="true">
              <img
                src="/home/talking.webp"
                width={960}
                height={400}
                alt=""
                decoding="async"
              />
            </div>
          </div>
        </section>

        <section className="sp-team-section" aria-label="Therapists">
          <div className="wrap">
            {siteContent.team.map((member, index) => (
              <article key={member.slug} className="sp-team-row">
                <div
                  className={`sp-team-portrait sp-team-tilt-${index % 3}`}
                  role="img"
                  style={{ backgroundColor: member.paperColour }}
                  aria-label={`${member.name} photo to be confirmed`}
                >
                  <img src="/brand/symbol-navy.svg" alt="" width={348} height={512} />
                </div>
                <div className="sp-team-body">
                  <h2>{member.name}</h2>
                  <dl className="sp-team-summary">
                    <div>
                      <dt>Qualification</dt>
                      <dd>
                        {member.qualifications.status === "confirmed" ? (
                          member.qualifications.value
                        ) : (
                          <ToBeConfirmed />
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>Languages</dt>
                      <dd>
                        {member.languages.status === "confirmed" ? (
                          member.languages.value.join(", ")
                        ) : (
                          <ToBeConfirmed />
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>Topics</dt>
                      <dd>
                        {member.topicSlugs.status === "confirmed" ? (
                          member.topicSlugs.value.join(", ")
                        ) : (
                          <ToBeConfirmed />
                        )}
                      </dd>
                    </div>
                  </dl>
                  <details className="sp-team-details">
                    <summary>Read more</summary>
                    <div className="sp-team-extra">
                      <dl className="sp-facts" style={{ margin: 0, borderTop: 0 }}>
                        <div className="sp-fact-row">
                          <dt className="sp-icon-label">
                            <LabelIcon kind="registration" />
                            <span className="sp-label-text">Registration</span>
                          </dt>
                          <dd>
                            {member.registration.status === "confirmed" ? (
                              member.registration.value
                            ) : (
                              <ToBeConfirmed />
                            )}
                          </dd>
                        </div>
                        <div className="sp-fact-row">
                          <dt className="sp-icon-label">
                            <LabelIcon kind="evening-availability" />
                            <span className="sp-label-text">Evening availability</span>
                          </dt>
                          <dd>
                            {member.eveningAvailability.status ===
                            "confirmed" ? (
                              member.eveningAvailability.value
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
                            {member.feeClinicPaise.status === "confirmed" ? (
                              formatPaiseAsINR(member.feeClinicPaise.value)
                            ) : (
                              <ToBeConfirmed />
                            )}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  </details>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="sp-closing sp-closing-divided">
          <div className="wrap sp-closing-inner">
            <p>Not sure who to choose? Ask the clinic.</p>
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
