"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import type { UserRole } from "@/lib/contracts";
import { FieldError } from "./Notice";
import { field, label, primaryButton, quietButton } from "./styles";

const RESEND_SECONDS = 30;
const OFFLINE = "We could not reach The Pause. Check your internet and try again.";

function sendError(status?: number) {
  if (status === 429) return "Too many codes were asked for. Please wait a while, then try again.";
  if (status === 400) return "We could not send the code. Check the address and try again.";
  return "We could not send the code. This is a problem on our side. Please try again later, or call the clinic.";
}

function codeError(code?: string, status?: number) {
  if (status === 429) return "Too many tries. Please wait a minute, then try again.";
  if (code === "INVALID_OTP") return "That code is not right. Please check it and try again.";
  if (code === "OTP_EXPIRED") return "That code is too old. Please ask for a new one.";
  if (code === "TOO_MANY_ATTEMPTS") return "That code was tried too many times. Please ask for a new one.";
  return "We could not log you in. Please try again.";
}

/** Email first, then the 6-digit code. It never says whether an account exists. */
export function EmailLogin({ onDone }: { onDone: (role: UserRole) => void }) {
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const working = useRef(false);
  const codeField = useRef<HTMLInputElement>(null);
  const emailField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  useEffect(() => {
    if (sentTo) codeField.current?.focus();
  }, [sentTo]);

  /** One request at a time. */
  async function only(work: () => Promise<string>) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setError("");
    setError(await work().catch(() => OFFLINE));
    working.current = false;
    setBusy(false);
  }

  function send(address: string) {
    return only(async () => {
      const { error: failed } = await authClient.emailOtp.sendVerificationOtp({ email: address, type: "sign-in" });
      if (failed) return sendError(failed.status);
      setSentTo(address);
      setCode("");
      setWait(RESEND_SECONDS);
      return "";
    });
  }

  async function submitEmail(event: FormEvent) {
    event.preventDefault();
    const address = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(address)) {
      setError("Enter your email address, like name@example.com.");
      emailField.current?.focus();
      return;
    }
    await send(address);
  }

  function logIn(otp: string) {
    return only(async () => {
      const { data, error: failed } = await authClient.signIn.emailOtp({ email: sentTo!, otp });
      if (failed) {
        setCode("");
        codeField.current?.focus();
        return codeError(failed.code, failed.status);
      }
      onDone((data.user as { role?: UserRole }).role ?? "patient");
      return "";
    });
  }

  if (!sentTo) {
    return (
      <form onSubmit={submitEmail} noValidate>
        <label className={label} htmlFor="email">Email</label>
        <input
          ref={emailField} id="email" type="email" autoComplete="email" inputMode="email" className={field}
          value={email} onChange={(e) => setEmail(e.target.value)}
          aria-invalid={Boolean(error)} aria-describedby="email-help email-error"
        />
        <p id="email-help" className="mt-1.5 text-muted-foreground">We’ll email you a 6-digit code. There is no password.</p>
        <div aria-live="polite"><FieldError id="email-error">{error}</FieldError></div>
        <button className={`${primaryButton} mt-5 max-sm:w-full`} disabled={busy}>{busy ? "Sending…" : "Send code"}</button>
      </form>
    );
  }

  return (
    <form onSubmit={(event) => { event.preventDefault(); if (code.length === 6) void logIn(code); else setError("Enter all 6 digits."); }} noValidate>
      <p className="mb-5">We sent a code to <strong className="break-all">{sentTo}</strong>. It works for 10 minutes. If you can’t see it, look in spam.</p>
      <label className={label} htmlFor="code">6-digit code</label>
      <input
        ref={codeField} id="code" type="text" inputMode="numeric" autoComplete="one-time-code" readOnly={busy}
        className={`${field} max-w-56 text-2xl tracking-[0.3em]`} value={code}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
          setCode(digits);
          setError("");
          if (digits.length === 6) void logIn(digits);
        }}
        aria-invalid={Boolean(error)} aria-describedby="code-error"
      />
      <div aria-live="polite"><FieldError id="code-error">{error}</FieldError></div>
      <button className={`${primaryButton} mt-5 max-sm:w-full`} disabled={busy}>{busy ? "Checking…" : "Continue"}</button>
      <div className="mt-3 flex flex-wrap gap-x-6">
        <button type="button" className={quietButton} disabled={busy || wait > 0} onClick={() => void send(sentTo)}>
          {wait > 0 ? `Send a new code in ${wait}s` : "Send a new code"}
        </button>
        <button type="button" className={quietButton} disabled={busy} onClick={() => { setSentTo(null); setError(""); setWait(0); }}>
          Use a different email
        </button>
      </div>
    </form>
  );
}
