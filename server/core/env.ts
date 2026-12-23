import "server-only";

const onVercel = () => Boolean(process.env.VERCEL);

export function appUrl() {
  return (process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

/** Online sessions stay hidden until the video service passes its privacy check. */
export function onlineEnabled() {
  return process.env.ONLINE_BOOKING_ENABLED === "true";
}

export type PaymentConfig =
  | { mode: "mock" }
  | { mode: "razorpay"; keyId: string; keySecret: string };

export function paymentConfig(): PaymentConfig {
  if (process.env.PAYMENTS_MODE === "mock") {
    // Pretend payments confirm bookings for free, so never on a public site.
    if (onVercel()) throw new Error("PAYMENTS_MODE=mock is only for a local computer.");
    return { mode: "mock" };
  }
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) throw new Error("Razorpay keys are missing.");
  if (!keyId.startsWith("rzp_test_") && process.env.PAYMENTS_LIVE !== "true") {
    throw new Error("Live Razorpay keys need PAYMENTS_LIVE=true.");
  }
  return { mode: "razorpay", keyId, keySecret };
}

export type EmailConfig = { mode: "console" } | { mode: "resend"; apiKey: string; from: string };

export function emailConfig(): EmailConfig {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    if (onVercel()) throw new Error("RESEND_API_KEY is missing.");
    return { mode: "console" };
  }
  return { mode: "resend", apiKey, from: process.env.EMAIL_FROM ?? "The Pause <onboarding@resend.dev>" };
}
