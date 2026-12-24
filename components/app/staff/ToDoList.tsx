import type { ApplicationRowDto } from "@/lib/contracts";
import { formatDateTime } from "@/lib/format";
import { PendingLink } from "../PendingLink";
import { tapLink } from "../styles";
import type { ToDo } from "./range";

export function ToDoList({ items, forms = [] }: {
  items: ToDo[];
  /** New therapists whose form waits for the admin. */
  forms?: ApplicationRowDto[];
}) {
  const count = items.length + forms.length;
  if (count === 0) return null;
  return (
    <section aria-labelledby="to-do" className="mb-8 app-yellow rounded-3xl px-5 py-4">
      <h2 id="to-do" className="text-xl">Needs action ({count})</h2>
      <ul className="mt-1 divide-y divide-[#152c5033]">
        {forms.map((form) => (
          <li key={form.id} className="app-tap grid gap-x-5 py-2.5 sm:grid-cols-[13rem_1fr] sm:items-center">
            <strong>Check a new therapist</strong>
            <PendingLink href={`/coordinator/therapists/forms/${form.id}`} className={`${tapLink} app-open break-words`}>{form.name}</PendingLink>
          </li>
        ))}
        {items.map(({ booking, what }) => (
          <li key={booking.id + what} className="app-tap grid gap-x-5 py-2.5 sm:grid-cols-[13rem_1fr_auto] sm:items-center">
            <strong>{what}</strong>
            <PendingLink
              href={`/coordinator/bookings/${booking.id}`}
              className={`${tapLink} app-open break-words`}
            >
              {booking.patientName}
            </PendingLink>
            <span className="text-sm text-balance">
              {formatDateTime(booking.startsAt)}, {booking.therapistName}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
