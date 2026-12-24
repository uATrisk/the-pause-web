import type { ReactNode } from "react";

/** Label and value rows, like the facts on the Services page. A long value drops under its label on a phone. */
export function Details({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="divide-y max-sm:rounded-2xl max-sm:border max-sm:border-[#7d8fa0] max-sm:bg-white max-sm:px-4">
      {items.map(([name, value]) => (
        <div key={name} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-0.5 py-3">
          <dt className="font-bold">{name}</dt>
          <dd className="max-w-full min-w-0 break-words text-muted-foreground sm:max-w-[70%] sm:text-right">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
