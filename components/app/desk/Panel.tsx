import type { ReactNode } from "react";

/** A white box with a name. Everything in the admin's and the therapists' pages stands in one. */
export function Panel({ id, title, name, aside, flush = false, className = "", children }: {
  /** For the heading, so a screen reader can name the box. */
  id: string;
  title: ReactNode;
  /** For a screen reader, when the title says less than it should. */
  name?: string;
  /** Beside the title, such as a link. */
  aside?: ReactNode;
  /** The rows inside reach the edges. */
  flush?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={name} aria-labelledby={name ? undefined : id} className={`min-w-0 rounded-2xl border border-line bg-white ${className}`}>
      <div className="flex min-h-13 flex-wrap items-center justify-between gap-x-4 px-5 pt-3.5 pb-1">
        <h2 id={id} className="text-[1.35rem] leading-tight">{title}</h2>
        {aside}
      </div>
      <div className={flush ? "pb-1.5" : "px-5 pt-1.5 pb-5"}>{children}</div>
    </section>
  );
}

/** The numbers that count, side by side in one box. */
export function Figures({ items }: { items: { name: string; value: ReactNode; more?: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-border min-[1024px]:grid-cols-4">
      {items.map(({ name, value, more }) => (
        <div key={name} className="flex min-w-0 flex-col bg-white px-4 py-3.5 sm:px-5 sm:py-4">
          <dt className="text-sm font-bold text-muted-foreground">{name}</dt>
          <dd className="mt-1 text-[1.65rem] leading-tight font-bold tracking-[-0.03em] break-words sm:text-[1.9rem]">{value}</dd>
          {more && <dd className="mt-1 text-sm text-muted-foreground">{more}</dd>}
        </div>
      ))}
    </dl>
  );
}
