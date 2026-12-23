import type { Metadata } from "next";
import { ContactButton } from "@/components/site/ContactButton";
import { PageFade } from "@/components/site/PageFade";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { formatPaiseAsINR, siteContent } from "@/content/site";

export const metadata: Metadata = {
  title: "Our team — The Pause",
  description:
    "Read about each therapist and choose the person you'd like to see.",
};

function ToBeConfirmed() {
  return <span className="sp-tbc">To be confirmed</span>;
}

export default function TeamPage() {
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
              <h1>Who you’ll talk to</h1>
              <p className="sp-intro-lead">
                Read about each therapist and choose the person you’d like to
                see.
              </p>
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
                    <i className="mark" aria-hidden="true" />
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
                        <dl
                          className="sp-facts"
                          style={{ margin: 0, borderTop: 0 }}
                        >
                          <div className="sp-fact-row">
                            <dt className="sp-icon-label">
                              <svg
                                className="sketch-icon"
                                aria-hidden="true"
                                viewBox="0 0 100 100"
                              >
                                <use
                                  href="#notebook"
                                  filter="url(#pencil-fine)"
                                />
                              </svg>
                              Registration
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
                              <svg
                                className="sketch-icon"
                                aria-hidden="true"
                                viewBox="0 0 100 100"
                              >
                                <use href="#moon" filter="url(#pencil-fine)" />
                              </svg>
                              Evening availability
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
                              <svg
                                className="sketch-icon"
                                aria-hidden="true"
                                viewBox="0 0 100 100"
                              >
                                <use href="#cup" filter="url(#pencil-fine)" />
                              </svg>
                              Fee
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

          <section className="sp-band-blue sp-plaster">
            <div className="wrap sp-team-closing">
              <div className="sp-team-closing-copy">
                <p>Not sure who to choose? Ask the clinic.</p>
              </div>
              <ContactButton className="solid">
                <svg aria-hidden="true">
                  <use href="#chat" />
                </svg>
                Get in touch
              </ContactButton>
            </div>
          </section>
        </main>
      </PageFade>
      <SiteFooter />
    </>
  );
}
