import type { CoordinatorBookingDto } from "@/lib/contracts";
import { formatFee, formatPlace, formatTime } from "@/lib/format";
import { PendingLink } from "../PendingLink";
import { StatusText } from "../StatusText";
import { tapLink } from "../styles";
import { PAYMENT } from "../words";

/** Beside the name on a phone, or under everything on a very small one. */
export const STATUS_CELL = "sm:max-lg:pt-1.5 max-[379px]:col-start-2 min-[380px]:max-lg:col-start-3 min-[380px]:max-lg:row-start-1 sm:max-lg:pt-2";

/** One day's bookings. Columns on a laptop, stacked on a phone. */
export function BookingList({ bookings }: { bookings: CoordinatorBookingDto[] }) {
  return (
    <ul className="app-list divide-y">
      {bookings.map((b) => (
        <li
          key={b.id}
          className="app-tap grid grid-cols-[5rem_1fr] gap-x-3 gap-y-0.5 py-3 sm:py-2.5 min-[380px]:grid-cols-[5rem_1fr_auto] lg:grid-cols-[6rem_1.5fr_1.3fr_8rem_11rem_12rem] lg:items-center lg:gap-x-5"
        >
          <span className="font-bold max-lg:row-span-4 sm:max-lg:pt-2.5">{formatTime(b.startsAt)}</span>
          <span className="min-w-0">
            <PendingLink
              href={`/coordinator/bookings/${b.id}`}
              className={`${tapLink} app-open break-words max-sm:min-h-0 lg:min-h-0`}
            >
              {b.patientName}
            </PendingLink>
            <span className="block text-sm text-muted-foreground max-lg:hidden">{b.reference}</span>
          </span>
          <span className="break-words max-lg:col-start-2 max-lg:col-end-[-1]">{b.therapistName}</span>
          <span className="max-lg:col-start-2 max-lg:col-end-[-1]">
            {formatPlace(b)}
            <span className="text-muted-foreground max-sm:block lg:hidden"><span className="max-sm:hidden"> · </span>{paymentText(b)}</span>
          </span>
          <span className="max-lg:hidden">{paymentText(b)}</span>
          <span className={STATUS_CELL}>
            {b.status !== "confirmed" && <StatusText status={b.status} short />}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function paymentText({ payment }: Pick<CoordinatorBookingDto, "payment">) {
  return payment ? `${PAYMENT[payment.status]},\u00a0${formatFee(payment.amountPaise)}` : "No payment";
}
