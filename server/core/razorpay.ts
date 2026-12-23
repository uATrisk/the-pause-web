import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { paymentConfig } from "./env";
import { AppError } from "./errors";

export interface RemotePayment {
  id: string;
  order_id: string | null;
  amount: number;
  currency: string;
  status: "created" | "authorized" | "captured" | "refunded" | "failed";
  amount_refunded: number;
}

async function call<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  const config = paymentConfig();
  if (config.mode !== "razorpay") throw new Error("Razorpay is not in use.");
  let response: Response;
  try {
    response = await fetch(`https://api.razorpay.com/v1${path}`, {
      method,
      headers: {
        Authorization: `Basic ${Buffer.from(`${config.keyId}:${config.keySecret}`).toString("base64")}`,
        "Content-Type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
  } catch {
    throw new AppError("PAYMENT_UNAVAILABLE");
  }
  if (!response.ok) {
    console.error(`[razorpay] ${method} answered ${response.status}`);
    throw new AppError("PAYMENT_UNAVAILABLE");
  }
  return (await response.json()) as T;
}

export const createOrder = (amount: number, receipt: string) =>
  call<{ id: string }>("POST", "/orders", { amount, currency: "INR", receipt });
export const fetchPayment = (id: string) =>
  call<RemotePayment>("GET", `/payments/${encodeURIComponent(id)}`);
export const capturePayment = (id: string, amount: number) =>
  call<RemotePayment>("POST", `/payments/${encodeURIComponent(id)}/capture`, { amount, currency: "INR" });
export const fetchOrderPayments = (orderId: string) =>
  call<{ items: RemotePayment[] }>("GET", `/orders/${encodeURIComponent(orderId)}/payments`);
export const refundPayment = (id: string, amount: number) =>
  call<{ id: string; status: "pending" | "processed" | "failed" }>(
    "POST", `/payments/${encodeURIComponent(id)}/refund`, { amount },
  );

function sameHmac(content: string, secret: string, signature: string) {
  const expected = Buffer.from(createHmac("sha256", secret).update(content).digest("hex"));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export function checkoutSignatureOk(orderId: string, paymentId: string, signature: string) {
  const config = paymentConfig();
  return config.mode === "razorpay" && sameHmac(`${orderId}|${paymentId}`, config.keySecret, signature);
}

export function webhookSignatureOk(rawBody: string, signature: string) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  return Boolean(secret) && sameHmac(rawBody, secret!, signature);
}
