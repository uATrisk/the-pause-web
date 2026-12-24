import type { BookingStatus } from "@/lib/contracts";
import { STATUS } from "./words";

/** How a booking stands, in plain words. Only an unpaid one asks for attention. */
export function StatusText({ status, short = false }: { status: BookingStatus; short?: boolean }) {
  return (
    <span className={status === "held" ? "font-bold" : "text-muted-foreground"}>
      {short && status === "expired" ? "Not paid in time" : STATUS[status]}
    </span>
  );
}
