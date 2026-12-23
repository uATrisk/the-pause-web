"use client";
import type { CheckoutDto, ConfirmPaymentInput } from "./contracts";

export type CheckoutOutcome =
  | { status: "paid"; payment: ConfirmPaymentInput }
  | { status: "dismissed" };

interface RazorpayResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}
type RazorpayConstructor = new (options: Record<string, unknown>) => { open(): void };

const SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";

function loadRazorpay(): Promise<RazorpayConstructor> {
  const ready = () => (window as unknown as { Razorpay?: RazorpayConstructor }).Razorpay;
  return new Promise((resolve, reject) => {
    const existing = ready();
    if (existing) return resolve(existing);
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.onload = () => {
      const loaded = ready();
      if (loaded) resolve(loaded);
      else reject(new Error("Payment window could not load."));
    };
    script.onerror = () => {
      script.remove();
      reject(new Error("Payment window could not load."));
    };
    document.head.appendChild(script);
  });
}

/**
 * Opens the payment window. The script loads only now, on the payment step.
 * Rejects if the window cannot load, so show "Try again" in that case.
 * "paid" is only the browser's word: always call confirmPayment(payment) next.
 */
export async function openCheckout(checkout: CheckoutDto): Promise<CheckoutOutcome> {
  if (checkout.provider === "mock") {
    const paid = window.confirm("TEST MODE: no money moves. Press OK to act as if you paid.");
    if (!paid) return { status: "dismissed" };
    return {
      status: "paid",
      payment: {
        bookingId: checkout.bookingId,
        orderId: checkout.orderId,
        paymentId: checkout.orderId.replace("mock_order_", "mock_pay_"),
        signature: "mock",
      },
    };
  }

  const Razorpay = await loadRazorpay();
  return new Promise((resolve) => {
    new Razorpay({
      key: checkout.keyId,
      order_id: checkout.orderId,
      amount: checkout.amountPaise,
      currency: checkout.currency,
      name: "The Pause",
      description: `Booking ${checkout.reference}`,
      prefill: checkout.prefill,
      theme: { color: "#102949" },
      handler: (r: RazorpayResponse) =>
        resolve({
          status: "paid",
          payment: {
            bookingId: checkout.bookingId,
            orderId: r.razorpay_order_id,
            paymentId: r.razorpay_payment_id,
            signature: r.razorpay_signature,
          },
        }),
      // Stops late payments for a time that has already been released.
      timeout: Math.max(30, Math.floor((Date.parse(checkout.holdExpiresAt) - Date.now()) / 1000)),
      modal: { ondismiss: () => resolve({ status: "dismissed" }) },
    }).open();
  });
}
