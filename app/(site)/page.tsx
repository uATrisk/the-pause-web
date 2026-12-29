import type { Metadata, Viewport } from "next";
import type { CSSProperties } from "react";
import { preload } from "react-dom";
import { BookButton } from "@/components/site/BookButton";
import { ContactButton } from "@/components/site/ContactButton";
import { FeelHeardWriting } from "@/components/site/FeelHeardWriting";
import { HomeExperience } from "@/components/site/HomeExperience";
import { LabelIcon } from "@/components/site/LabelIcon";
import { PHONE, preview, PRINTS } from "@/components/site/pictures";
import { PrintButton } from "@/components/site/PrintButton";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { StructuredData } from "@/components/site/StructuredData";
import { faqs } from "@/content/faq";
import { PAPER, WALL } from "@/lib/app-name";
import { getSiteContent } from "@/server/site-content";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("home");

/** On phones the blue wall begins at the top of the screen. */
export const viewport: Viewport = { themeColor: [{ media: PHONE, color: WALL }, { color: PAPER }] };

export default async function HomePage() {
  const { clinic } = await getSiteContent();
  preload("/home/wall.webp", { as: "image", fetchPriority: "low", media: "(min-width: 761px)" });
  preload("/home/wall-phone.webp", { as: "image", fetchPriority: "low", media: PHONE });
  preload("/home/heard-brush.webp", { as: "image", fetchPriority: "high", media: "(min-width: 761px)" });
  preload("/home/heard-brush-phone.webp", { as: "image", fetchPriority: "high", media: PHONE });

  return (
    <>
      <StructuredData page="home" />
      <a className="skip" href="#support">
        Skip to main content
      </a>
      <main>
        <HomeExperience>
          <SiteHeader />
          <div className="wall">
            <div className="wrap wall-grid">
              <div className="intro">
                <h1>
                  A space to
                  <FeelHeardWriting />
                </h1>
                <p>
                  For the loud thoughts, the&nbsp;quiet&nbsp;ones, and everything in between.
                  <b>Making space for mental health.</b>
                </p>
                <div className="actions">
                  <BookButton className="solid">
                    <svg aria-hidden="true">
                      <use href="#calendar" />
                    </svg>
                    Book a session
                  </BookButton>
                  <button type="button" className="minute" id="quiet">
                    <span>
                      <i className="mark" aria-hidden="true" />
                    </span>
                    <b>Take a minute</b>
                  </button>
                </div>
              </div>
              <div className="gallery" role="group" aria-label="Art on our wall">
                <PrintButton
                  className="print mind"
                  ariaLabel="Enlarge the flower print"
                  fullSrc="/home/mind.webp"
                  alt="Orange flowers growing from a cobalt blue silhouette"
                  mirrored
                >
                  <img
                    {...PRINTS.mind}
                    className="soft"
                    style={{ "--preview": preview("mind") } as CSSProperties}
                    alt="Orange flowers growing from a cobalt blue silhouette"
                  />
                </PrintButton>
                <PrintButton
                  className="print lake"
                  ariaLabel="Enlarge the lake painting"
                  fullSrc="/home/lake.webp"
                  alt="A watercolour of a person sitting beneath a pine tree by a blue mountain lake"
                >
                  <img
                    {...PRINTS.lake}
                    className="soft"
                    style={{ "--preview": preview("lake") } as CSSProperties}
                    fetchPriority="high"
                    alt="A watercolour of a person sitting beneath a pine tree by a blue mountain lake"
                  />
                </PrintButton>
                <PrintButton
                  className="print sun"
                  ariaLabel="Enlarge the sun print"
                  fullSrc="/home/sun.webp"
                  alt="An orange sun rising above blue waves"
                >
                  <img
                    {...PRINTS.sun}
                    className="soft"
                    style={{ "--preview": preview("sun") } as CSSProperties}
                    alt="An orange sun rising above blue waves"
                  />
                </PrintButton>
              </div>
            </div>
          </div>
        </HomeExperience>

        <section id="support">
          <div className="wrap split">
            <div className="lead">
              <h2>
                What’s on
                <br /> your mind?
              </h2>
              <p>
                You don’t have to find the perfect words. Sometimes, it helps to start with something that feels familiar.
              </p>
              <img
                className="conversation"
                src="/home/talking.webp"
                srcSet="/home/talking-720.webp 720w, /home/talking.webp 960w"
                sizes="(max-width: 760px) 288px, 400px"
                loading="lazy"
                width={960}
                height={400}
                decoding="async"
                alt="A tangled thread loosens as two people talk."
              />
            </div>
            <div className="topics">
              <details name="topics">
                <summary>
                  <span className="stamp">
                    <svg aria-hidden="true" viewBox="0 0 100 100">
                      <use href="#tangle" />
                    </svg>
                  </span>
                  Stress &amp; anxiety
                </summary>
                <div className="inside">
                  <blockquote>
                    “I lie down to rest, and my mind calls a meeting.”
                  </blockquote>
                  <p>
                    You might start with the last time you felt that pressure
                    and how it affected the rest of your day.
                  </p>
                  <BookButton>Book a session</BookButton>
                </div>
              </details>
              <details name="topics">
                <summary>
                  <span className="stamp">
                    <svg aria-hidden="true" viewBox="0 0 100 100">
                      <use href="#rain" />
                    </svg>
                  </span>
                  Low mood
                </summary>
                <div className="inside">
                  <blockquote>
                    “Even the things I love have started to feel like homework.”
                  </blockquote>
                  <p>
                    You can talk about changes you’ve noticed in your energy,
                    sleep or interest in the people around you.
                  </p>
                  <BookButton>Book a session</BookButton>
                </div>
              </details>
              <details name="topics">
                <summary>
                  <span className="stamp">
                    <svg aria-hidden="true" viewBox="0 0 100 100">
                      <use href="#song" />
                    </svg>
                  </span>
                  Relationships
                </summary>
                <div className="inside">
                  <blockquote>
                    “We’ve had this argument so often, we both know our lines.”
                  </blockquote>
                  <p>
                    Think of one conversation that felt difficult. What did you
                    wish the other person understood?
                  </p>
                  <BookButton>Book a session</BookButton>
                </div>
              </details>
              <details name="topics">
                <summary>
                  <span className="stamp">
                    <svg aria-hidden="true" viewBox="0 0 100 100">
                      <use href="#boat" />
                    </svg>
                  </span>
                  Life changes
                </summary>
                <div className="inside">
                  <blockquote>
                    “I got the change I wanted. So why do I miss how things were?”
                  </blockquote>
                  <p>
                    A move, a loss or a new responsibility can change how you
                    see yourself. There’s room to talk about what you miss and
                    what you want next.
                  </p>
                  <BookButton>Book a session</BookButton>
                </div>
              </details>
            </div>
          </div>
        </section>

        <section id="clinic">
          <div className="wrap">
            <div className="windows">
              <figure>
                <img
                  loading="lazy"
                  decoding="async"
                  src="/home/sign.webp"
                  srcSet="/home/sign-480.webp 480w, /home/sign-720.webp 720w, /home/sign.webp 1242w"
                  sizes="(max-width: 760px) 46vw, 26vw"
                  width={1242}
                  height={1634}
                  alt="The Pause sign above the reception desk"
                />
              </figure>
              <figure>
                <img
                  loading="lazy"
                  decoding="async"
                  src="/home/room.webp"
                  srcSet="/home/room-480.webp 480w, /home/room-720.webp 720w, /home/room.webp 1260w"
                  sizes="(max-width: 760px) 46vw, 26vw"
                  width={1260}
                  height={1710}
                  alt="The olive sofa and armchair in the clinic’s consultation room"
                />
              </figure>
            </div>
            <div className="lead">
              <h2>
                Inside
                <br /> The Pause
              </h2>
              <p>
                These are the rooms where we meet. Some people arrive with a
                question they’ve had for years. Others want to talk about
                something that happened this morning.
              </p>
              <p>Either is a good place to start.</p>
              <div className="clinic-location">
                <LabelIcon kind="location" />
                <div>
                  <p className="clinic-address">{clinic.streetAddress}</p>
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
              <ContactButton className="solid">
                <svg aria-hidden="true">
                  <use href="#chat" />
                </svg>
                Talk to the clinic
              </ContactButton>
            </div>
          </div>
        </section>

        <section id="faq">
          <div className="wrap split">
            <div className="lead">
              <h2>
                Before your
                <br /> first session
              </h2>
              <img className="faq-ink" src="/ink/welcome.webp" alt="" width={860} height={654} loading="lazy" decoding="async" />
            </div>
            <div>
              {faqs.map((faq) => (
                <details key={faq.question}>
                  <summary>{faq.question}</summary>
                  <div className="inside">
                    {faq.sketch ? (
                      <p className="inside-with-sketch">
                        <LabelIcon kind={faq.sketch} />
                        <span>{faq.answer}</span>
                      </p>
                    ) : (
                      <p>{faq.answer}</p>
                    )}
                    {faq.action?.kind === "book" && (
                      <BookButton>{faq.action.label}</BookButton>
                    )}
                    {faq.action?.kind === "contact" && (
                      <ContactButton>{faq.action.label}</ContactButton>
                    )}
                  </div>
                </details>
              ))}
            </div>
          </div>
          <div className="valley">
            <img
              loading="lazy"
              decoding="async"
              src="/home/valley.webp"
              srcSet="/home/valley-640.webp 640w, /home/valley-1080.webp 1080w, /home/valley-1440.webp 1440w, /home/valley.webp 2089w"
              sizes="100vw"
              width={2089}
              height={753}
              alt=""
            />
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
