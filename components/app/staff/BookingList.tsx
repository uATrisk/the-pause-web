import type { CoordinatorBookingDto } from "@/lib/contracts";
import { formatFee, formatPlace, formatTime } from "@/lib/format";
import { Standing } from "../desk/Standing";
import { PendingLink } from "../PendingLink";
import { tapLink } from "../styles";
import { METHOD, PAYMENT } from "../words";

/** Bookings, usually of one day. Columns where there is room, stacked on a phone. */
export function BookingList({ bookings, line = true, plain = false, when }: {
  bookings: CoordinatorBookingDto[];
  /** With an ink line above. Off where the part already has one. */
  line?: boolean;
  /** Beside the day on a laptop, where the lines of the days are enough. */
  plain?: boolean;
  /** What stands first in the row, when it is not only the time. */
  when?: (booking: CoordinatorBookingDto) => string;
}) {
  return (
    <div className="@container">
      <ul className={`app-list desk-list divide-y ${line ? "" : "border-t-0!"} ${plain ? "min-[1200px]:border-y-0!" : ""}`}>
        {bookings.map((b) => (
          <li
            key={b.id}
            className={`app-tap grid gap-x-4 gap-y-0.5 py-3 @3xl:items-center ${when
              ? "grid-cols-1 @md:grid-cols-[1fr_auto] @3xl:grid-cols-[13rem_1.2fr_9.5rem_12rem_9.5rem]"
              : "grid-cols-[4.75rem_1fr] @md:grid-cols-[4.75rem_1fr_auto] @3xl:grid-cols-[4.75rem_1.4fr_1.2fr_8.5rem_9.5rem_9rem]"}`}
          >
            {when ? (
              <PendingLink href={`/coordinator/bookings/${b.id}`} className={`${tapLink} app-open min-h-0!`}>{when(b)}</PendingLink>
            ) : (
              <>
                <span className="font-bold @max-3xl:row-span-3">{formatTime(b.startsAt)}</span>
                <span className="min-w-0">
                  <PendingLink href={`/coordinator/bookings/${b.id}`} className={`${tapLink} app-open min-h-0! break-words`}>{b.patientName}</PendingLink>
                  <span className="hidden text-sm text-muted-foreground @3xl:block">{b.reference}</span>
                </span>
              </>
            )}
            {/* One line of words where it is narrow, three columns where it is not. */}
            <span className={`text-muted-foreground @max-3xl:row-start-2 @3xl:contents ${when ? "" : "@max-3xl:col-start-2"}`}>
              <span className="break-words @3xl:text-foreground">{b.therapistName}</span><span className="@3xl:hidden">, </span>
              <span className="@max-3xl:lowercase @3xl:text-foreground">{formatPlace(b)}</span><span className="@3xl:hidden">. </span>
              <span className="@max-3xl:block @2xl:inline!">{paymentText(b)}</span>
            </span>
            <span className={when ? "@md:@max-3xl:col-start-2 @md:@max-3xl:row-start-1" : "col-start-2 @md:@max-3xl:col-start-3 @md:@max-3xl:row-start-1 @3xl:col-start-auto"}><Standing status={b.status} /></span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function paymentText({ payment, clinicPayment }: Pick<CoordinatorBookingDto, "payment"> & Partial<Pick<CoordinatorBookingDto, "clinicPayment">>) {
  if (clinicPayment) return `Paid,\u00a0${formatFee(clinicPayment.amountPaise)}, ${METHOD[clinicPayment.method].toLowerCase().replace("upi", "UPI")}`;
  return payment ? `${PAYMENT[payment.status]},\u00a0${formatFee(payment.amountPaise)}` : "No payment";
}
