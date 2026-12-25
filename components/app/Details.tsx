import type { ReactNode } from "react";

/** "below": the value stands under its label, over the whole width, for lists and long words. */
export type DetailsItem = readonly [name: string, value: ReactNode, place?: "below"];

/** Label and value rows, like the facts on the Services page. A long value drops under its label on a phone. */
export function Details({ items }: { items: DetailsItem[] }) {
  return (
    <dl className="app-details divide-y max-sm:rounded-2xl max-sm:border max-sm:border-line max-sm:bg-white max-sm:px-4">
      {items.map(([name, value, place]) => (
        <div key={name} className={place === "below" ? "py-3" : "flex flex-wrap items-baseline justify-between gap-x-6 gap-y-0.5 py-3"}>
          <dt className="font-bold">{name}</dt>
          <dd className={`min-w-0 break-words text-muted-foreground ${place === "below" ? "mt-1" : "max-w-full sm:max-w-[70%] sm:text-right"}`}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
