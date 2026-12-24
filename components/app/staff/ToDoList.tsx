import { formatDateTime } from "@/lib/format";
import { PendingLink } from "../PendingLink";
import { tapLink } from "../styles";
import type { ToDo } from "./range";

export function ToDoList({ items }: { items: ToDo[] }) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="to-do" className="mb-8 app-yellow rounded-3xl px-5 py-4">
      <h2 id="to-do" className="text-xl">Needs action ({items.length})</h2>
      <ul className="mt-1 divide-y divide-[#152c5033]">
        {items.map(({ booking, what }) => (
          <li key={booking.id + what} className="grid gap-x-5 py-2.5 sm:grid-cols-[13rem_1fr_auto] sm:items-center">
            <strong>{what}</strong>
            <PendingLink
              href={`/coordinator/bookings/${booking.id}`}
              className={`${tapLink} break-words`}
            >
              {booking.patientName}
            </PendingLink>
            <span className="text-sm">
              {formatDateTime(booking.startsAt)}, {booking.therapistName}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
