import { longDay } from "@/lib/dates";

/** The day at the head of a row: its number large, as in a diary, and its name small. */
export function DayName({ day, today, month = false, className = "" }: {
  day: string;
  today: string;
  /** Also say the month, where it is a new one. */
  month?: boolean;
  className?: string;
}) {
  const [name, , of] = longDay(day).split(" ");
  const below = day === today ? "Today" : month ? of.slice(0, 3) : null;
  return (
    <h3 className={`flex items-baseline gap-2 font-sans tracking-normal ${day === today ? "text-accent" : ""} ${className}`}>
      <span className="sr-only">{day === today && "Today, "}{longDay(day)}</span>
      <span aria-hidden="true" className="desk-number text-[2.5rem]">{Number(day.slice(8))}</span>
      <span aria-hidden="true" className="text-[0.95rem] leading-tight font-bold">
        {name.slice(0, 3)}
        {below && <span className="block text-sm font-normal text-muted-foreground">{below}</span>}
      </span>
    </h3>
  );
}
