import type { BookingStatus } from "@/lib/contracts";
import { STATUS } from "../words";
import { Tick } from "./Tick";

/** How a booking stands, for a list that is read quickly. What is still to come is blue, what is over is quiet. */
export function Standing({ status }: { status: BookingStatus }) {
  if (status === "completed") return <span className="inline-flex items-center gap-1.5 text-muted-foreground"><Tick className="size-5" />{STATUS.completed}</span>;
  if (status === "held") return <span className="slip">{STATUS.held}</span>;
  return <span className={status === "confirmed" ? "font-bold text-accent" : "text-muted-foreground"}>{status === "expired" ? "Not paid in time" : STATUS[status]}</span>;
}
