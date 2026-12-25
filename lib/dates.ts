/** Calendar dates in India, written YYYY-MM-DD. */
const DAY = 86_400_000;

export function indiaDate(at: string | number | Date): string {
  return new Date(new Date(at).getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10);
}

/** The clock time in India, written HH:MM. */
export function indiaTime(at: string | number | Date): string {
  return new Date(new Date(at).getTime() + 5.5 * 3_600_000).toISOString().slice(11, 16);
}

export function indiaToday(): string {
  return indiaDate(Date.now());
}

export function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^20\d{2}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value;
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
}

/** Whole days from one date to another. */
export function daysBetween(from: string, to: string): number {
  return (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY;
}

function format(date: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", ...options }).format(
    new Date(`${date}T00:00:00Z`)
  );
}

/** Thursday, 24 December */
/** For a list of days: true where the reader has to be told the month. */
export function startsMonth(days: string[], i: number, today: string) {
  return days[i].slice(0, 7) !== (i === 0 ? today : days[i - 1]).slice(0, 7);
}

export function longDay(date: string): string {
  return format(date, { weekday: "long", day: "numeric", month: "long" });
}

/** Thu, 24 Dec */
export function shortDay(date: string): string {
  return format(date, { weekday: "short", day: "numeric", month: "short" });
}

/** Thursday */
export function weekday(date: string): string {
  return format(date, { weekday: "long" });
}

/** 24 Dec */
export function dayMonth(date: string): string {
  return format(date, { day: "numeric", month: "short" }) + yearIfFar(date);
}

/** 21 to 27 Dec, or 28 Dec to 3 Jan */
export function daySpan(from: string, to: string): string {
  const first = from.slice(0, 7) === to.slice(0, 7) ? String(Number(from.slice(8))) : format(from, { day: "numeric", month: "short" });
  return `${first} to ${dayMonth(to)}`;
}

/** The year, only when it could be mistaken for another one. */
export function yearIfFar(date: string): string {
  return Math.abs(daysBetween(indiaToday(), date)) > 180 ? ` ${date.slice(0, 4)}` : "";
}

/** Items that share an India date, in the order they arrive. */
export function groupByDay<T extends { startsAt: string }>(items: T[]): [string, T[]][] {
  const days = new Map<string, T[]>();
  for (const item of items) {
    const day = indiaDate(item.startsAt);
    days.set(day, [...(days.get(day) ?? []), item]);
  }
  return [...days];
}
