import { shortDay } from "@/lib/dates";

/** The day of a session as a leaf of a calendar. The words beside it say the same to a screen reader. */
export function DayTile({ date }: { date: string }) {
  const [weekday, day] = shortDay(date).split(", ");
  const [number, month] = day.split(" ");
  return (
    <span aria-hidden="true" className="grid w-14 shrink-0 justify-items-center self-start rounded-xl bg-secondary py-1.5 text-[0.8rem] leading-tight font-bold text-muted-foreground">
      {weekday}
      <span className="font-heading text-[1.6rem] leading-[1.05] font-normal tracking-[-0.03em] text-foreground">{number}</span>
      {month}
    </span>
  );
}
