import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/app/account/PrintButton";
import { Details } from "@/components/app/Details";
import { BackLink } from "@/components/app/BackLink";
import { PageHeading } from "@/components/app/PageHeading";
import { PendingLink } from "@/components/app/PendingLink";
import { narrow, tapLink } from "@/components/app/styles";
import { PAYMENT, PLACE } from "@/components/app/words";
import { CLINIC_PHONE_DISPLAY, CLINIC_STREET_ADDRESS } from "@/content/site";
import { formatDate, formatFee, formatTime } from "@/lib/format";
import { getMyBooking, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "Payment receipt — The Pause" };

export default async function ReceiptPage({ params }: PageProps<"/account/bookings/[id]/receipt">) {
  const me = await requireRole("patient");
  const b = await getMyBooking((await params).id);
  if (!b?.payment?.paidAt) notFound();
  const { payment } = b;
  return (
    <>
      <PageHeading title="Payment receipt" back={<BackLink href={`/account/bookings/${b.id}`} name="Back to this session">This session</BackLink>}>
        <span className="block">The Pause, Center for Mental Health &amp; Psychological Care</span>
        <span className="block text-base">{CLINIC_STREET_ADDRESS}</span>
        <span className="block text-base">{CLINIC_PHONE_DISPLAY}</span>
      </PageHeading>
      <div className={`${narrow} sm:pt-3 pb-14`}>
        {payment.isTest && <p className="mb-3 font-bold">Test payment. No real money was taken.</p>}
        <Details
          items={[
            ["Receipt", b.reference],
            ["Name", me.fullName ?? me.email],
            ["For", `Session with ${b.therapist.name}, ${PLACE[b.format].toLowerCase()}`],
            ["Session date", `${formatDate(b.startsAt)}, ${formatTime(b.startsAt)}`],
            ["Paid on", formatDate(payment.paidAt!)],
            ["Amount", <strong key="amount" className="text-foreground">{formatFee(payment.amountPaise)}</strong>],
            ["Status", PAYMENT[payment.status]],
            ...(payment.paymentId ? [["Payment ID", payment.paymentId] as [string, string]] : []),
          ]}
        />
        <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 print:hidden">
          <PrintButton />
          <PendingLink href={`/account/bookings/${b.id}`} className={`${tapLink} max-sm:hidden`}>Back</PendingLink>
        </div>
      </div>
    </>
  );
}
