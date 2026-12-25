import { longDay, weekday } from "@/lib/dates";

/** The day a page is about, as big as in a diary. */
export function DeskDate({ day, today, as: Heading = "h1" }: { day: string; today: string; as?: "h1" | "h2" }) {
  const month = longDay(day).split(" ").pop();
  return (
    <Heading className="desk-date" tabIndex={Heading === "h1" ? -1 : undefined}>
      <span className="sr-only">{day === today && "Today, "}{longDay(day)}</span>
      <span aria-hidden="true" className="desk-number">{Number(day.slice(8))}</span>
      <span aria-hidden="true">{weekday(day)}<br />{month}</span>
    </Heading>
  );
}
