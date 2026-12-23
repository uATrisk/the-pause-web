import { preload } from "react-dom";
import { BookButton } from "@/components/site/BookButton";
import { ContactButton } from "@/components/site/ContactButton";
import { FeelHeardWriting } from "@/components/site/FeelHeardWriting";
import { HomeExperience } from "@/components/site/HomeExperience";
import { LabelIcon } from "@/components/site/LabelIcon";
import { PrintButton } from "@/components/site/PrintButton";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { CLINIC_MAPS_HREF, CLINIC_STREET_ADDRESS } from "@/content/site";

export default function HomePage() {
  preload("/home/wall.webp", { as: "image" });
  preload("/home/heard-brush.webp", { as: "image" });

  return (
    <>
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
                  Personalised therapy and psychological care for whatever’s on
                  your mind.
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
                    Take a minute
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
                    src="/home/mind.webp"
                    srcSet="/home/mind-480.webp 480w, /home/mind-640.webp 640w, /home/mind.webp 790w"
                    sizes="(max-width: 760px) 38vw, 22vw"
                    width={790}
                    height={987}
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
                    src="/home/lake.webp"
                    srcSet="/home/lake-640.webp 640w, /home/lake-960.webp 960w, /home/lake-1280.webp 1280w, /home/lake.webp 1860w"
                    sizes="(max-width: 760px) 69vw, 40vw"
                    width={1860}
                    height={846}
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
                    src="/home/sun.webp"
                    srcSet="/home/sun-480.webp 480w, /home/sun.webp 700w"
                    sizes="(max-width: 760px) 37vw, 21vw"
                    width={700}
                    height={525}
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
                Choose a topic to see how you might put what you’re feeling into
                words.
              </p>
              <img
                className="conversation"
                src="/home/talking.webp"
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
                    “Even when I’m trying to rest, my mind is making a list of
                    everything that could go wrong.”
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
                    “Even the things I look forward to have started to feel like
                    work.”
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
                    “We keep having the same argument and I want to understand
                    why.”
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
                    “I wanted this change, but I’m finding it harder than I
                    expected.”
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
                  <p className="clinic-address">{CLINIC_STREET_ADDRESS}</p>
                  <a
                    className="maps-link"
                    href={CLINIC_MAPS_HREF}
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
            </div>
            <div>
              <details>
                <summary>How do I book an appointment?</summary>
                <div className="inside">
                  <p>
                    Choose “Book a session” and call or message the clinic. Let
                    us know a day or time that works for you. The clinic will
                    confirm your appointment directly.
                  </p>
                  <BookButton>Book a session</BookButton>
                </div>
              </details>
              <details>
                <summary>What if I don’t know what to say?</summary>
                <div className="inside">
                  <p className="inside-with-sketch">
                    <LabelIcon kind="registration" />
                    <span>
                      “I’m not sure where to start” is enough. Bring questions,
                      jot down a few thoughts beforehand, or begin with how today
                      has been.
                    </span>
                  </p>
                </div>
              </details>
              <details>
                <summary>What does a session cost?</summary>
                <div className="inside">
                  <p>
                    Ask the clinic for current fees, the session length and the
                    available appointment formats before choosing a time.
                  </p>
                  <ContactButton>Ask about fees</ContactButton>
                </div>
              </details>
              <details>
                <summary>What do I need to share when booking?</summary>
                <div className="inside">
                  <p className="inside-with-sketch">
                    <LabelIcon kind="cancellation" />
                    <span>
                      Your preferred day and time are enough to start the
                      conversation. You can save personal details for your
                      appointment and ask your clinician how confidentiality
                      works.
                    </span>
                  </p>
                </div>
              </details>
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
