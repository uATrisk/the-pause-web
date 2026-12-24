"use client";

import { useRef, useState, type ComponentProps } from "react";
import { isDate, shortDay, yearIfFar } from "@/lib/dates";
import { field } from "./styles";

interface DateFieldProps extends Omit<ComponentProps<"input">, "type" | "value" | "onChange" | "className"> {
  value: string;
  onChange: (date: string) => void;
  /** The words in the box, when not the day itself. */
  text?: string;
  /** A small word before the date. */
  before?: string;
  /** Inside another box, so without one of its own. */
  bare?: boolean;
  className?: string;
}

/**
 * A date that reads the same in every browser, like "Thu, 24 Dec". The browser's own field lies invisible
 * on top, so its calendar, the keyboard and screen readers work as always.
 */
export function DateField({ value, onChange, text, before, bare = false, className = "", ...input }: DateFieldProps) {
  const words = text ?? (isDate(value) ? shortDay(value) + yearIfFar(value) : "Choose a date");
  return (
    <span
      className={`relative flex min-h-12 items-center gap-2 ${
        bare
          ? "rounded-lg px-1 has-focus-visible:outline-2 has-focus-visible:outline-primary"
          : `${field} py-0! has-focus-visible:outline-2 has-focus-visible:outline-primary has-aria-invalid:border-destructive`
      } ${className}`}
    >
      {before && <span aria-hidden="true" className="text-muted-foreground">{before}</span>}
      <span aria-hidden="true" className={`min-w-0 truncate ${bare ? "" : "flex-1"}`}>{words}</span>
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4.2 6.4c4.9-.5 10.6-.5 15.7 0 .4 4.3.3 8.9-.1 13.2-5 .5-10.4.5-15.5 0-.4-4.4-.4-8.9-.1-13.2ZM4.2 10.6c5.2-.3 10.5-.3 15.7 0M8.2 3.8v4M15.9 3.8v4" />
      </svg>
      <input {...input} type="date" value={value} onChange={(e) => onChange(e.target.value)} className="app-date" />
    </span>
  );
}

const TYPING_MS = 800;

/** A date that opens something at once. Typed dates wait until the person stops, so half a date never does. */
export function DateJump({ value, onPick, ...rest }: Omit<DateFieldProps, "onChange" | "text"> & {
  onPick: (date: string) => void;
  text?: (date: string) => string;
}) {
  const { text, ...input } = rest;
  const [draft, setDraft] = useState(value);
  const [shown, setShown] = useState(value);
  const typed = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  if (value !== shown) {
    setShown(value);
    setDraft(value);
  }

  function pick(date: string) {
    clearTimeout(timer.current);
    if (!isDate(date)) setDraft(value);
    else if (date !== value) onPick(date);
  }

  return (
    <DateField
      {...input}
      value={draft}
      text={text && isDate(draft) ? text(draft) : undefined}
      onPointerDown={() => { typed.current = false; }}
      onKeyDown={(e) => { typed.current = true; if (e.key === "Enter") pick(draft); }}
      onBlur={() => pick(draft)}
      onChange={(date) => {
        setDraft(date);
        clearTimeout(timer.current);
        if (typed.current) timer.current = setTimeout(() => { if (isDate(date)) pick(date); }, TYPING_MS);
        else pick(date);
      }}
    />
  );
}
