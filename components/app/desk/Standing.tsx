import type { BookingStatus } from "@/lib/contracts";
import { STATUS } from "../words";

const MARK: Record<BookingStatus, string> = {
  confirmed: "bg-[#2256ac] border-[#2256ac]",
  completed: "bg-[#2f7a5b] border-[#2f7a5b]",
  held: "bg-white border-[#b9770e]",
  no_show: "bg-[#b9770e] border-[#b9770e]",
  cancelled: "bg-white border-[#7d8fa0]",
  expired: "bg-white border-[#7d8fa0]",
};

/** How a booking stands, for a list that is read quickly. The word says it, the small mark only helps to find it. */
export function Standing({ status }: { status: BookingStatus }) {
  return (
    <span className="inline-flex items-baseline gap-2">
      <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-full border-2 ${MARK[status]}`} />
      {status === "expired" ? "Not paid in time" : STATUS[status]}
    </span>
  );
}
