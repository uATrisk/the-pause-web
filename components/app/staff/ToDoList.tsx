import type { ApplicationRowDto, OverviewDto } from "@/lib/contracts";
import { indiaDate, shortDay } from "@/lib/dates";
import { formatTime } from "@/lib/format";
import { PendingLink } from "../PendingLink";
import { tapLink } from "../styles";
import type { ToDo } from "./range";

const SHOWN = 6;

interface Item { key: string; what: string; name: string; href: string; more?: string }

/** Everything that waits for the admin, oldest first. Gone when nothing does. */
export function ToDoList({ items, forms = [], edits = [], emails = [] }: {
  items: ToDo[];
  /** New therapists whose form waits for the admin. */
  forms?: ApplicationRowDto[];
  edits?: OverviewDto["editsWaiting"];
  emails?: OverviewDto["emailsFailed"];
}) {
  const all: Item[] = [
    ...emails.map((e) => ({ key: `email-${e.bookingId}`, what: "An email did not go out", name: `Booking ${e.reference}`, href: `/coordinator/bookings/${e.bookingId}`, more: "Please tell the patient yourself." })),
    ...forms.map((f) => ({ key: f.id, what: "Check a new therapist", name: f.name, href: `/coordinator/therapists/forms/${f.id}` })),
    ...edits.map((e) => ({ key: `edit-${e.therapistId}`, what: "Check a changed profile", name: e.name, href: `/coordinator/therapists/${e.therapistId}` })),
    ...items.map(({ booking, what }) => ({
      key: booking.id + what, what, name: booking.patientName, href: `/coordinator/bookings/${booking.id}`,
      more: `${shortDay(indiaDate(booking.startsAt))}, ${formatTime(booking.startsAt)}, ${booking.therapistName}`,
    })),
  ];
  if (all.length === 0) return null;
  const row = ({ key, what, name, href, more }: Item) => (
    <li key={key} className="app-tap grid gap-x-5 px-5 py-2.5 @2xl:grid-cols-[13rem_1fr_auto] @2xl:items-center">
      <strong>{what}</strong>
      <PendingLink href={href} className={`${tapLink} app-open min-h-0! font-normal! break-words`}>{name}</PendingLink>
      <span className="text-sm text-muted-foreground">{more}</span>
    </li>
  );
  return (
    <section aria-labelledby="to-do" className="@container min-w-0 overflow-hidden rounded-2xl border border-[#e3cd83] bg-white">
      <h2 id="to-do" className="app-yellow px-5 py-3 text-[1.35rem] leading-tight">Needs action ({all.length})</h2>
      <ul className="divide-y">{all.slice(0, SHOWN).map(row)}</ul>
      {all.length > SHOWN && (
        <details className="group border-t">
          <summary className="flex min-h-12 cursor-pointer items-center px-5 font-bold text-accent group-open:hidden">Show {all.length - SHOWN} more</summary>
          <ul className="divide-y">{all.slice(SHOWN).map(row)}</ul>
        </details>
      )}
    </section>
  );
}
