import type { ReactNode } from "react";

/** Label and value pairs, side by side on wider screens. */
export function Details({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[11rem_1fr]">
      {items.map(([name, value]) => (
        <div key={name} className="contents">
          <dt className="text-muted-foreground max-sm:-mb-2.5">{name}</dt>
          <dd className="min-w-0 font-bold break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
