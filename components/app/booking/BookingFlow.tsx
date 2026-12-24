"use client";

import { useRouter } from "next/navigation";
import { useEffect, useReducer, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { keepBooking, keptBooking } from "@/lib/booking/kept";
import {
  bookingInput, firstState, heldCheckout, nextState, resumed, stepNumber, STEPS, toKeep, type KeptBooking, type Step,
} from "@/lib/booking/machine";
import { openCheckout } from "@/lib/checkout";
import type { BookingOptionsDto, CurrentUserDto } from "@/lib/contracts";
import { confirmPayment, startBooking } from "@/server/actions/patient";
import { CallClinic } from "../CallClinic";
import { Notice } from "../Notice";
import { BackButton, BackLink } from "../BackLink";
import { PageHeading } from "../PageHeading";
import { StepLine } from "../StepLine";
import { fetchInk, type InkName } from "../Ink";
import { quietButton, textLink } from "../styles";
import { useAction } from "../useAction";
import { DetailsStep } from "./DetailsStep";
import { PayStep } from "./PayStep";
import { PrivacyStep } from "./PrivacyStep";
import { TherapistStep } from "./TherapistStep";
import { TimeStep } from "./TimeStep";
import { TopicStep } from "./TopicStep";
import { useStepHistory } from "./useStepHistory";

const HEADINGS: Record<Step, [string, InkName]> = {
  topic: ["What do you need help with?", "talker"],
  therapist: ["Choose a therapist", "choosing"],
  time: ["Choose a time", "clock"],
  privacy: ["Your privacy", "lock"],
  details: ["Your details", "writing"],
  pay: ["Check and pay", "receipt"],
};

interface BookingFlowProps {
  options: BookingOptionsDto;
  user: CurrentUserDto | null;
  /** The therapist chosen on another page. That step is then skipped when they help with the topic. */
  wanted?: string | null;
}

/** Whether this document has shown a booking already. Only its first one can go on from before a reload. */
let begun = false;
const never = () => () => {};

/** The answers live in this page, and in this tab until the session is paid (lib/booking/kept.ts). */
export function BookingFlow(props: BookingFlowProps) {
  const [kept] = useState(() => {
    if (typeof window === "undefined" || begun) return null;
    const found = keptBooking();
    const { topics, therapists } = props.options;
    return found && topics.some((t) => t.slug === found.topic) && therapists.some((t) => t.slug === (found.therapist ?? t.slug)) ? found : null;
  });
  // The server does not know about kept answers, so the page first takes over what the server made.
  const ready = useSyncExternalStore(never, () => true, () => false);
  useEffect(() => { begun = true; }, []);
  return <Steps key={ready && kept ? "resumed" : "new"} {...props} ready={ready} kept={ready ? kept : null} />;
}

function Steps({ options, user, wanted = null, ready, kept }: BookingFlowProps & { ready: boolean; kept: KeptBooking | null }) {
  const router = useRouter();
  const userId = user?.id ?? null;
  const [state, send] = useReducer(nextState, user !== null, (signedIn) => (kept ? resumed(kept, userId, Date.now()) : firstState(signedIn)));
  const { pending, run } = useAction();
  const [loadingUser, loadUser] = useTransition();
  const top = useRef<HTMLDivElement>(null);
  const shown = useRef(state.step);

  useEffect(() => {
    if (shown.current === state.step) return;
    shown.current = state.step;
    window.scrollTo(0, 0);
    top.current?.querySelector("h1")?.focus({ preventScroll: true });
  }, [state.step]);

  useStepHistory(stepNumber(state.step) - 1, pending, () => send({ type: "back" }), { ready, resumed: kept !== null });

  useEffect(() => {
    // Once money may have moved, a page that is loaded again must not offer to pay again.
    if (ready) keepBooking(state.step === "topic" || state.payment !== "ready" ? null : toKeep(state, userId));
  }, [ready, state, userId]);

  // The drawing of the next step is there before the step is.
  const upcoming = STEPS[stepNumber(state.step)];
  useEffect(() => {
    if (!upcoming) return;
    const timer = setTimeout(() => fetchInk(HEADINGS[upcoming][1]), 800);
    return () => clearTimeout(timer);
  }, [upcoming]);

  const therapist = options.therapists.find((t) => t.slug === state.therapist);
  const topic = options.topics.find((t) => t.slug === state.topic);

  function pay() {
    // One run covers the hold, the payment window and the check, so nothing can start twice.
    return run(async () => {
      send({ type: "paying" });
      let checkout = heldCheckout(state, Date.now());
      if (!checkout) {
        const input = bookingInput(state);
        if (!input) return done;
        const started = await startBooking(input).catch(() => offline);
        send({ type: "started", result: started });
        if (!started.ok) return done;
        checkout = started.data;
      }
      const outcome = await openCheckout(checkout).catch(() => null);
      if (!outcome) send({ type: "windowFailed" });
      else if (outcome.status === "dismissed") send({ type: "windowClosed" });
      else {
        const result = await confirmPayment(outcome.payment).catch(() => offline);
        send({ type: "paid", result });
        if (result.ok && result.data.status === "confirmed") router.replace(`/book/confirmed/${checkout.bookingId}`);
      }
      return done;
    });
  }

  const preferred = options.therapists.find((t) => t.slug === wanted);
  const [title, sketch]: [string, InkName] = state.step === "privacy" && state.privacy && !state.signedIn ? ["Your email", "writing"] : HEADINGS[state.step];
  const locked = pending || state.payment !== "ready";
  return (
    <div ref={top}>
      <PageHeading title={title} sketch={sketch} back={
        state.step === "topic" ? <BackLink href="/" name="Back to the homepage">Home</BackLink>
          : state.payment === "ready" ? <BackButton disabled={locked} onClick={() => send({ type: "back" })} />
          : <div className="h-11 sm:hidden" />
      }>
        {state.step === "topic" && preferred && <p>With {preferred.name}</p>}
        <p className="text-base sm:mt-2">Step {stepNumber(state.step)} of {STEPS.length}</p>
        <StepLine part={stepNumber(state.step) / STEPS.length} />
      </PageHeading>
      <div key={state.step} className="app-step mx-auto max-w-[42.5rem] px-5 pb-14 sm:pt-3">
        {state.step !== "topic" && state.payment === "ready" ? (
          <button type="button" className={`${quietButton} max-sm:hidden`} disabled={locked} onClick={() => send({ type: "back" })}>
            <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5m6-6.5L5 12l6 6.5" /></svg>
            Back
          </button>
        ) : (
          <div className="h-2 max-sm:hidden" />
        )}
        {state.problem && (
          <div className="my-4">
            <Notice tone={state.payment === "checking" ? "info" : "error"}>
              {state.problem.message}{" "}
              {state.problem.help === "account" && <a className={textLink} href="/account">My profile</a>}
              {state.problem.help === "clinic" && <CallClinic before="If it keeps happening, call us on" />}
              {state.payment === "checking" && <span className="mt-1 block"><CallClinic before="Questions? Call us on" /></span>}
            </Notice>
          </div>
        )}
        <div className="sm:mt-3">
          {state.step === "topic" && (
            <TopicStep topics={options.topics} value={state.topic} onNext={(value) => {
              send({ type: "topic", topic: value });
              if (preferred?.topicSlugs.includes(value) && state.therapist === null) send({ type: "therapist", therapist: preferred.slug });
            }} />
          )}
          {state.step === "therapist" && (
            <TherapistStep
              therapists={options.therapists.filter((t) => state.topic !== null && t.topicSlugs.includes(state.topic))}
              value={state.therapist}
              missed={preferred && state.topic !== null && !preferred.topicSlugs.includes(state.topic) ? preferred.name : null}
              onNext={(value) => send({ type: "therapist", therapist: value })}
              onOtherTopic={() => send({ type: "back" })}
            />
          )}
          {state.step === "time" && therapist && (
            <TimeStep
              key={state.slotsVersion}
              therapist={therapist}
              onlineEnabled={options.onlineEnabled}
              version={state.slotsVersion}
              value={state.slot}
              own={state.checkout ? state.slot : null}
              audioOnly={state.audioOnly}
              onNext={(slot, audioOnly) => send({ type: "slot", slot, audioOnly })}
              onOtherTherapist={() => send({ type: "back" })}
            />
          )}
          {state.step === "privacy" && (
            <PrivacyStep
              agreed={state.privacy}
              signedIn={state.signedIn}
              onAgree={() => send({ type: "privacy" })}
              onSignedIn={() => {
                send({ type: "signedIn" });
                loadUser(() => router.refresh());
              }}
            />
          )}
          {state.step === "details" &&
            (loadingUser && !user ? (
              <p role="status" className="min-h-72 py-6 text-muted-foreground">One moment…</p>
            ) : (
              <DetailsStep
                online={state.slot?.format === "online"}
                first={state.details ?? { fullName: user?.fullName ?? "", phone: user?.phone ?? "" }}
                errors={state.fields}
                onNext={(details) => send({ type: "details", details })}
              />
            ))}
          {state.step === "pay" && therapist && topic && state.slot && (
            <PayStep
              therapist={therapist} slot={state.slot} audioOnly={state.audioOnly} topic={topic.label}
              holdExpiresAt={state.checkout?.holdExpiresAt ?? null}
              pending={pending} payment={state.payment} onPay={() => void pay()}
            />
          )}
        </div>
      </div>
    </div>
  );
}

const done = { ok: true as const, data: null };
const offline = {
  ok: false as const,
  error: { code: "SERVER_ERROR" as const, message: "We could not reach The Pause. Check your internet and try again." },
};
