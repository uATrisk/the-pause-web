import "server-only";
import { and, eq, gt, inArray, isNotNull, lt, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { booking, bookingEvent, payment, slot } from "@/db/schema";
import type { BookingStatus, ConfirmPaymentInput } from "@/lib/contracts";
import { queueEmail } from "./email";
import { paymentConfig } from "./env";
import { AppError, logError } from "./errors";
import {
  capturePayment, checkoutSignatureOk, createOrder, fetchOrderPayments, fetchPayment, refundPayment,
  type RemotePayment,
} from "./razorpay";
import { expireStaleHolds, hasActiveBooking } from "./slots";

/** Makes sure the payment row has an order at the payment service. */
export async function ensureOrder(row: { id: string; amountPaise: number; orderId: string | null }) {
  if (row.orderId) return row.orderId;
  const orderId = paymentConfig().mode === "mock"
    ? `mock_order_${row.id}`
    : (await createOrder(row.amountPaise, row.id)).id;
  // Two clicks can race here. The first order saved wins.
  const [saved] = await getDb().update(payment)
    .set({ orderId: sql`coalesce(${payment.orderId}, ${orderId})` })
    .where(eq(payment.id, row.id))
    .returning({ orderId: payment.orderId });
  return saved.orderId!;
}

/**
 * Records money that has really arrived. Safe to call many times for the same
 * payment: the browser, the webhook and the daily job all end up here.
 */
export async function settle(orderId: string, paymentId: string): Promise<BookingStatus> {
  const status = await getDb().transaction(async (tx) => {
    const [ref] = await tx
      .select({ bookingId: payment.bookingId, slotId: booking.slotId })
      .from(payment).innerJoin(booking, eq(booking.id, payment.bookingId))
      .where(eq(payment.orderId, orderId));
    if (!ref) throw new AppError("NOT_FOUND");

    // Lock order everywhere: slot first, then booking.
    const [s] = await tx.select().from(slot).where(eq(slot.id, ref.slotId)).for("update");
    const [b] = await tx.select().from(booking).where(eq(booking.id, ref.bookingId)).for("update");
    const [p] = await tx.select().from(payment).where(eq(payment.bookingId, ref.bookingId)).for("update");
    if (p.status !== "created" && p.status !== "failed") {
      if (p.paymentId !== paymentId) console.error(`[payments] second payment on booking ${b.reference}, check Razorpay`);
      return b.status;
    }

    let confirm = b.status === "held";
    if (b.status === "expired" && !s.removedAt && s.startsAt > new Date()) {
      await expireStaleHolds(tx, [s.id]);
      confirm = !(await hasActiveBooking(tx, s.id));
    }

    await tx.update(payment)
      .set({ paymentId, paidAt: sql`now()`, status: confirm ? "paid" : "refund_pending" })
      .where(eq(payment.id, p.id));
    await tx.insert(bookingEvent)
      .values({ bookingId: b.id, kind: confirm ? "confirmed" : "paid_too_late" });
    await queueEmail(tx, b.id, confirm ? "confirmed" : "paid_too_late", paymentId);
    if (!confirm) return b.status;
    await tx.update(booking)
      .set({ status: "confirmed", holdExpiresAt: null, updatedAt: sql`now()` })
      .where(eq(booking.id, b.id));
    return "confirmed" as const;
  });
  if (status !== "confirmed") await processRefunds(orderId);
  return status;
}

/** Checks a payment with Razorpay itself, collects it if needed, then records it. */
export async function settleFromRemote(orderId: string, remote: RemotePayment): Promise<BookingStatus | null> {
  const [row] = await getDb().select().from(payment).where(eq(payment.orderId, orderId));
  if (!row) return null;
  if (remote.order_id !== orderId || remote.amount !== row.amountPaise || remote.currency !== "INR") {
    throw new AppError("PAYMENT_NOT_VERIFIED");
  }
  if (remote.status === "authorized") {
    try {
      remote = await capturePayment(remote.id, row.amountPaise);
    } catch (error) {
      // The webhook may have collected it a moment earlier.
      remote = await fetchPayment(remote.id);
      if (remote.status !== "captured") throw error;
    }
  }
  if (remote.status !== "captured") return null;
  return settle(orderId, remote.id);
}

export async function confirmPayment(patientId: string, input: ConfirmPaymentInput) {
  const [row] = await getDb()
    .select({ orderId: payment.orderId, provider: payment.provider })
    .from(payment).innerJoin(booking, eq(booking.id, payment.bookingId))
    .where(and(eq(booking.id, input.bookingId), eq(booking.patientId, patientId)));
  if (!row) throw new AppError("NOT_FOUND");
  if (row.orderId === null || row.orderId !== input.orderId) throw new AppError("PAYMENT_NOT_VERIFIED");

  let status: BookingStatus | null;
  if (row.provider === "mock" && paymentConfig().mode === "mock") {
    const expected = row.orderId.replace("mock_order_", "mock_pay_");
    if (input.paymentId !== expected || input.signature !== "mock") {
      throw new AppError("PAYMENT_NOT_VERIFIED");
    }
    status = await settle(row.orderId, input.paymentId);
  } else {
    if (!checkoutSignatureOk(row.orderId, input.paymentId, input.signature)) {
      throw new AppError("PAYMENT_NOT_VERIFIED");
    }
    status = await settleFromRemote(row.orderId, await fetchPayment(input.paymentId));
  }
  if (status === null) throw new AppError("PAYMENT_NOT_VERIFIED");
  if (status === "expired" || status === "cancelled") {
    throw new AppError("SLOT_TAKEN", undefined,
      "That time was released before your payment arrived. We are refunding the full amount.");
  }
  return { bookingId: input.bookingId, status };
}

/** Sends waiting refunds. Pass an order to handle just that one. */
export async function processRefunds(orderId?: string) {
  const db = getDb();
  const rows = await db.select().from(payment)
    .where(and(
      eq(payment.status, "refund_pending"),
      isNotNull(payment.paymentId),
      orderId ? eq(payment.orderId, orderId) : undefined,
    ))
    .limit(50);
  for (const row of rows) {
    try {
      let done = row.provider === "mock";
      let refundId = row.refundId ?? (done ? `mock_refund_${row.id}` : null);
      if (!done) {
        // Ask first, so a lost answer last time never leads to a second refund.
        const remote = await fetchPayment(row.paymentId!);
        done = remote.amount_refunded >= row.amountPaise;
        if (remote.amount_refunded === 0) {
          const refund = await refundPayment(row.paymentId!, row.amountPaise);
          refundId = refund.id;
          done = refund.status === "processed";
        }
      }
      await db.update(payment)
        .set({ refundId, ...(done ? { status: "refunded" as const, refundedAt: sql`now()` } : {}) })
        .where(eq(payment.id, row.id));
    } catch (error) {
      logError("refund", error); // stays refund_pending, the daily job tries again
    }
  }
}

/** Finds payments that arrived while neither the browser nor the webhook told us. */
export async function reconcilePayments() {
  if (paymentConfig().mode !== "razorpay") return;
  const rows = await getDb()
    .select({ orderId: payment.orderId })
    .from(payment).innerJoin(booking, eq(booking.id, payment.bookingId))
    .where(and(
      eq(payment.status, "created"),
      eq(payment.provider, "razorpay"),
      isNotNull(payment.orderId),
      inArray(booking.status, ["held", "expired", "cancelled"]),
      gt(payment.createdAt, sql`now() - interval '4 days'`),
      lt(payment.createdAt, sql`now() - interval '10 minutes'`),
    ))
    .limit(50);
  for (const { orderId } of rows) {
    try {
      const { items } = await fetchOrderPayments(orderId!);
      const paid = items.find((p) => p.status === "captured" || p.status === "authorized");
      if (paid) await settleFromRemote(orderId!, paid);
    } catch (error) {
      logError("reconcile", error);
    }
  }
}
