import type { ReactNode } from "react";

/** A part of an admin's or a therapist's page: a line in ink, its name, and what belongs to it. */
export function Panel({ id, title, name, aside, className = "", children }: {
  /** For the heading, so a screen reader can name the part. */
  id: string;
  title: ReactNode;
  /** For a screen reader, when the title says less than it should. */
  name?: string;
  /** Beside the title, such as a link. */
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={name} aria-labelledby={name ? undefined : id} className={`desk-part ${className}`}>
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4">
        <h2 id={id} className="text-[1.6rem] leading-tight">{title}</h2>
        {aside}
      </div>
      <div className="pt-1.5">{children}</div>
    </section>
  );
}

/** The numbers that count, side by side. */
export function Figures({ items }: { items: { name: string; value: ReactNode; more?: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-6 min-[1024px]:grid-cols-4 min-[1024px]:gap-x-10">
      {items.map(({ name, value, more }) => (
        <div key={name} className="flex min-w-0 flex-col">
          <dt className="text-sm font-bold text-muted-foreground">{name}</dt>
          <dd className="mt-0.5 font-heading text-[2rem] leading-tight tracking-[-0.05em] break-words sm:text-[2.6rem]">{value}</dd>
          {more && <dd className="mt-1 text-sm text-muted-foreground">{more}</dd>}
        </div>
      ))}
    </dl>
  );
}
