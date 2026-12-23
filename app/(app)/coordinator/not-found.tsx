import { Empty } from "@/components/app/Empty";
import { PendingLink } from "@/components/app/PendingLink";
import { openableDays } from "@/components/app/staff/range";
import { outlineButton } from "@/components/app/styles";
import { shortDay } from "@/lib/dates";

export default function NotFound() {
  const { from, to } = openableDays();
  return (
    <div className="mx-auto max-w-[42.5rem] px-5 py-10">
      <Empty sketch="door" title="Not found">
        <p>
          We could not find this booking. Bookings can be opened only when the session is between {shortDay(from)} and{" "}
          {shortDay(to)}. Older and later ones are still listed under Bookings.
        </p>
        <PendingLink href="/coordinator/bookings" className={`${outlineButton} relative mt-5`}>See all bookings</PendingLink>
      </Empty>
    </div>
  );
}
