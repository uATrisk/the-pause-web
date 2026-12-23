import type { ReactNode } from "react";
import { FieldError } from "../Notice";

/** A tick box with a large area to tap. Never ticked in advance. */
export function Check({ id, checked, onChange, error, children }: {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2">
        <input
          id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)}
          className="mt-0.5 size-6 shrink-0 accent-primary" aria-invalid={Boolean(error)} aria-describedby={`${id}-error`}
        />
        <span>{children}</span>
      </label>
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}
