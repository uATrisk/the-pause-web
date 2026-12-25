import type { BookingStatus, ClinicMethod, PaymentStatus, SessionFormat, UserRole } from "@/lib/contracts";

export const PLACE: Record<SessionFormat, string> = { clinic: "At the clinic", online: "Online" };

export const STATUS: Record<BookingStatus, string> = {
  held: "Waiting for payment",
  confirmed: "Confirmed",
  cancelled: "Cancelled",
  completed: "Completed",
  no_show: "Did not attend",
  expired: "Not booked, payment was not finished",
};

export const PAYMENT: Record<PaymentStatus, string> = {
  created: "Not paid",
  paid: "Paid",
  failed: "Payment failed",
  refund_pending: "Refund in progress",
  refunded: "Refunded",
};

export const HOME: Record<UserRole, string> = {
  patient: "/account",
  clinician: "/clinician",
  coordinator: "/coordinator",
};

/** How the clinic took a payment itself. */
export const METHOD: Record<ClinicMethod, string> = { cash: "Cash", upi: "UPI", card: "Card", bank: "Bank transfer" };
