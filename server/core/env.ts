import "server-only";

const isHosted = () => Boolean(process.env.VERCEL) || process.env.HOSTED === "true";

export function appUrl() {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const url = process.env.BETTER_AUTH_URL || (vercel ? `https://${vercel}` : "http://localhost:3000");
  return url.replace(/\/$/, "");
}

/** This project's own addresses on Vercel. Login works from each of them. */
export function ownVercelUrls() {
  return [process.env.VERCEL_PROJECT_PRODUCTION_URL, process.env.VERCEL_BRANCH_URL, process.env.VERCEL_URL]
    .filter(Boolean).map((host) => `https://${host}`);
}

/** Online sessions stay hidden until the video service passes its privacy check. */
export function onlineEnabled() {
  return process.env.ONLINE_BOOKING_ENABLED === "true";
}

/** An online test site: pretend payments, with a notice on every booking screen. */
export function demoPayments() {
  return process.env.PAYMENTS_MODE === "demo";
}

export type PaymentConfig =
  | { mode: "mock" }
  | { mode: "razorpay"; keyId: string; keySecret: string };

export function paymentConfig(): PaymentConfig {
  if (demoPayments()) {
    // Never beside real payments, or on a site that people can find in search.
    if (process.env.PAYMENTS_LIVE === "true" || process.env.SITE_INDEXABLE === "true") {
      throw new Error("PAYMENTS_MODE=demo is only for a test site.");
    }
    return { mode: "mock" };
  }
  if (process.env.PAYMENTS_MODE === "mock") {
    // Pretend payments confirm bookings for free, so never on a public site.
    if (isHosted()) throw new Error("PAYMENTS_MODE=mock is only for a local computer.");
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

/** Without its own domain, Resend delivers only to the email address that owns the Resend account. */
export function emailReachesEveryone() {
  if (!process.env.RESEND_API_KEY) return false;
  const config = emailConfig();
  return config.mode === "resend" && !/@resend\.dev>?\s*$/i.test(config.from);
}

export function emailConfig(): EmailConfig {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    if (isHosted()) throw new Error("RESEND_API_KEY is missing.");
    return { mode: "console" };
  }
  return { mode: "resend", apiKey, from: process.env.EMAIL_FROM || "The Pause <onboarding@resend.dev>" };
}
