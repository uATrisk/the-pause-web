import type { Metadata } from "next";
import { ContactButton } from "@/components/site/ContactButton";
import { LabelIcon } from "@/components/site/LabelIcon";
import { SiteFooter } from "@/components/site/SiteFooter";
import { Scene } from "@/components/site/Scene";
import { SiteHeader } from "@/components/site/SiteHeader";
import { StructuredData } from "@/components/site/StructuredData";
import {
  formatSessionMinutes,
  formatTherapistFees,
  type SiteTeamMember,
} from "@/content/site";
import { BOOKING_OPEN } from "@/lib/flags";
import { pageMetadata } from "@/lib/seo";
import { getSiteContent } from "@/server/site-content";

export const metadata: Metadata = pageMetadata("team");

/** A test profile already says so once, under the name. */
const saysTest = (words: string) => /test profile|not a real person/i.test(words);

/** A row with nothing to say is left out for a real therapist. */
const isPlaceholder = (member: SiteTeamMember) => member.title.status === "unconfirmed";

function ToBeConfirmed() {
  return <span className="sp-tbc">To be confirmed</span>;
}

export default async function TeamPage() {
  const { team } = await getSiteContent();
  const placeholdersOnly = team.every(isPlaceholder);
  return (
    <>
      <StructuredData page="team" />
      <a className="skip" href="#main-content">
        Skip to main content
      </a>
      <SiteHeader className="site-page-header" />
      <main id="main-content" className="site-page">
        <section className="sp-intro sp-intro-team sp-scene">
          <div className="wrap">
            <h1>Who you’ll talk to</h1>
            <p className="sp-intro-lead">
              {placeholdersOnly
                ? "Our therapists’ profiles are on the way. Call or message the clinic and we’ll tell you who you can see."
                : "A few lines about each therapist. Go with the one you’d feel at ease with."}
            </p>
          </div>
          <Scene name="walk" first />
        </section>

        {!placeholdersOnly && (
        <section className="sp-team-section" aria-label="Therapists">
          <div className="wrap sp-cards sp-deck">
            {team.map((member, index) => (
              <article key={member.slug} id={member.slug} className="sp-team-row">
                {member.photoUrl.status === "confirmed" ? (
                  <div
                    className={`sp-team-portrait sp-team-tilt-${index % 3}`}
                    style={{ backgroundColor: member.paperColour }}
                  >
                    <img
                      className="sp-team-photo"
                      src={member.photoUrl.value}
                      alt={member.name}
                      width={640}
                      height={800}
                      decoding="async"
                    />
                  </div>
                ) : (
                  <div
                    className={`sp-team-portrait sp-team-tilt-${index % 3}`}
                    role="img"
                    style={{ backgroundColor: member.paperColour }}
                    aria-label={
                      isPlaceholder(member)
                        ? `${member.name} photo to be confirmed`
                        : `${member.name}, no photo yet`
                    }
                  >
                    <img src="/ink/chair.svg" alt="" width={200} height={200} loading="lazy" decoding="async" />
                  </div>
                )}
                <div className="sp-team-body">
                  <div className="sp-team-name">
                    <h2>{member.name}</h2>
                    {member.title.status === "confirmed" && !(member.isTest && saysTest(member.title.value)) && (
                      <p>{member.title.value}</p>
                    )}
                    {member.fees.status === "confirmed" && <p className="sp-team-fee">{formatTherapistFees(member.fees.value).split(/(?<=,) /).map((fee) => <span key={fee}>{fee} </span>)}</p>}
                    {member.isTest && <p className="sp-team-test">Test profile, not a real person</p>}
                  </div>
                  <dl className="sp-team-summary">
                    {!(member.isTest && member.qualifications.status === "confirmed" && saysTest(member.qualifications.value)) && <div>
                      <dt>Qualification</dt>
                      <dd>
                        {member.qualifications.status === "confirmed" ? (
                          member.qualifications.value
                        ) : (
                          <ToBeConfirmed />
                        )}
                      </dd>
                    </div>}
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
                    {!(member.topics.status === "confirmed" && member.topics.value.length === 0) && <div>
                      <dt>Topics</dt>
                      <dd>
                        {member.topics.status === "confirmed" ? (
                          member.topics.value.join(", ")
                        ) : (
                          <ToBeConfirmed />
                        )}
                      </dd>
                    </div>}
                  </dl>
                  {BOOKING_OPEN && !isPlaceholder(member) && (
                    <a className="outline sp-team-book" href={`/book?therapist=${member.slug}`}>Book with {member.name}</a>
                  )}
                  <details className="sp-team-details">
                    <summary>Read more</summary>
                    <div className="sp-team-extra">
                      {member.bio.status === "confirmed" && (
                        <p className="sp-team-bio">{member.bio.value}</p>
                      )}
                      <dl className="sp-facts" style={{ margin: 0, borderTop: 0 }}>
                        {(isPlaceholder(member) || member.registration.status === "confirmed") && (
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
                        )}
                        {(isPlaceholder(member) || member.eveningAvailability.status === "confirmed") && (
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
                        )}
                        {member.sessionMinutes.status === "confirmed" && (
                          <div className="sp-fact-row">
                            <dt className="sp-icon-label">
                              <LabelIcon kind="session-length" />
                              <span className="sp-label-text">Session length</span>
                            </dt>
                            <dd>{formatSessionMinutes(member.sessionMinutes.value)}</dd>
                          </div>
                        )}
                        {member.fees.status !== "confirmed" && (
                          <div className="sp-fact-row">
                            <dt className="sp-icon-label">
                              <LabelIcon kind="fee" />
                              <span className="sp-label-text">Fee</span>
                            </dt>
                            <dd><ToBeConfirmed /></dd>
                          </div>
                        )}
                      </dl>
                    </div>
                  </details>
                </div>
              </article>
            ))}
          </div>
        </section>
        )}

        <section className="sp-closing sp-scene sp-scene-end">
          <div className="wrap sp-closing-inner">
            <p>Can’t decide? Tell us a little, and we’ll help you choose.</p>
            <ContactButton className="solid">
              <svg aria-hidden="true">
                <use href="#chat" />
              </svg>
              Get in touch
            </ContactButton>
          </div>
          <Scene name="boat" />
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
