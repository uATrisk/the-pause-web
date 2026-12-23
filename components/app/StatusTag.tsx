import type { BookingStatus } from "@/lib/contracts";
import { STATUS } from "./words";

const COLOURS: Record<BookingStatus, string> = {
  held: "bg-[#fff0a5]",
  confirmed: "bg-[#d5e8f7]",
  completed: "bg-[#d3eee0]",
  no_show: "bg-[#ffdcc8]",
  cancelled: "bg-[#e8ecf0]",
  expired: "bg-[#e8ecf0]",
};

export function StatusTag({ status, short = false }: { status: BookingStatus; short?: boolean }) {
  return (
    <span className={`inline-block rounded-full px-3 py-1 text-sm leading-snug font-bold ${COLOURS[status]}`}>
      {short && status === "expired" ? "Not paid in time" : STATUS[status]}
    </span>
  );
}
