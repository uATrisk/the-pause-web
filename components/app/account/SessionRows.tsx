import type { PatientBookingDto } from "@/lib/contracts";
import { formatDate, formatTime } from "@/lib/format";
import { PendingLink } from "../PendingLink";
import { StatusTag } from "../StatusTag";
import { textLink } from "../styles";
import { PLACE } from "../words";

export function SessionRows({ bookings, remind = false }: { bookings: PatientBookingDto[]; remind?: boolean }) {
  return (
    <ul className="divide-y">
      {bookings.map((b) => (
        <li key={b.id} className="py-4">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <PendingLink href={`/account/bookings/${b.id}`} className={`${textLink} relative inline-flex min-h-11 items-center text-lg`}>
              {formatDate(b.startsAt)}, {formatTime(b.startsAt)}
            </PendingLink>
            <StatusTag status={b.status} />
          </div>
          <p>{b.therapist.name}, {PLACE[b.format].toLowerCase()}</p>
          {remind && b.status === "confirmed" && !b.intakeSubmitted && (
            <p className="mt-2 rounded-lg bg-[#fff7cf] px-3 py-1">
              Before your session:{" "}
              <PendingLink href={`/account/bookings/${b.id}/intake`} className={`${textLink} relative inline-flex min-h-11 items-center`}>
                answer a few private questions
              </PendingLink>
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}
