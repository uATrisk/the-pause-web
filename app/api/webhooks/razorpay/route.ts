import { after } from "next/server";
import { sendQueuedEmails } from "@/server/core/email";
import { AppError, logError } from "@/server/core/errors";
import { processRefunds, settleFromRemote } from "@/server/core/payments";
import { fetchPayment, webhookSignatureOk } from "@/server/core/razorpay";

export async function POST(request: Request) {
  const raw = await request.text(); // the signature covers the exact bytes
  if (!webhookSignatureOk(raw, request.headers.get("x-razorpay-signature") ?? "")) {
    return new Response("Bad signature", { status: 400 });
  }
  try {
    const event = JSON.parse(raw) as {
      event: string;
      payload?: { payment?: { entity?: { id?: string; order_id?: string } } };
    };
    const entity = event.payload?.payment?.entity;
    if (["payment.authorized", "payment.captured", "order.paid"].includes(event.event) && entity?.id && entity.order_id) {
      // Ask Razorpay for the current state instead of trusting an old message.
      await settleFromRemote(entity.order_id, await fetchPayment(entity.id));
      after(() => sendQueuedEmails().catch((error) => logError("email", error)));
    }
    if (event.event.startsWith("refund.") && entity?.order_id) await processRefunds(entity.order_id);
    return new Response("ok");
  } catch (error) {
    logError("webhook", error);
    // A mismatch will never fix itself. Anything else: Razorpay should try again.
    const final = error instanceof AppError && error.code === "PAYMENT_NOT_VERIFIED";
    return new Response("not processed", { status: final ? 200 : 500 });
  }
}
