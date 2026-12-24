"use client";

import { useState } from "react";
import { EmailLogin } from "../EmailLogin";
import { Notice } from "../Notice";
import { primaryButton } from "../styles";
import { Check } from "./Check";
import { LogoutButton } from "../LogoutButton";

/** The notice comes first. The email is asked for only after the person agrees. */
export function PrivacyStep({ agreed, signedIn, onAgree, onSignedIn }: {
  agreed: boolean;
  signedIn: boolean;
  onAgree: () => void;
  onSignedIn: () => void;
}) {
  const [ticked, setTicked] = useState(agreed);
  const [error, setError] = useState("");
  const [staff, setStaff] = useState(false);

  if (staff) {
    return (
      <div className="space-y-4">
        <Notice tone="info">That email belongs to a therapist. Booking needs a patient login, so log out and use a different email.</Notice>
        <LogoutButton />
      </div>
    );
  }
  if (agreed && !signedIn) {
    return (
      <>
        <h2 className="mb-4 text-2xl">Where should we send your booking?</h2>
        <EmailLogin onDone={(role) => (role === "clinician" ? setStaff(true) : onSignedIn())} />
      </>
    );
  }
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (ticked) onAgree();
        else setError("Please read and accept the privacy notice.");
      }}
    >
      <div className="space-y-4 text-lg leading-relaxed">
        <p>We use your details to arrange your session and share what you tell us only with the therapist you choose and the people who run the booking.</p>
        <p>The reception team does not see your reason for coming or your answers to private questions.</p>
        <p>Our payment and email services receive only what they need to do their part.</p>
      </div>
      <div className="mt-6">
        <Check id="privacy" checked={ticked} onChange={(value) => { setTicked(value); setError(""); }} error={error}>
          I have read this and agree to The Pause using my details this way.
        </Check>
      </div>
      <button className={`${primaryButton} mt-5 max-sm:w-full`}>Continue</button>
    </form>
  );
}
