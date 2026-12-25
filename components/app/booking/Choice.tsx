import type { ReactNode } from "react";

/** One large row to choose. `many`: a tick box, for a list where more than one can be chosen. */
export function Choice({ name, checked, onChange, many = false, disabled = false, children }: {
  name: string;
  checked: boolean;
  onChange: () => void;
  many?: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="flex min-h-16 cursor-pointer items-center gap-4 rounded-2xl border border-line bg-white px-4 py-3 transition-[color,background-color,border-color,scale,opacity] duration-200 not-has-disabled:max-sm:active:scale-[0.985] not-has-disabled:hover:bg-[#f3f8fc] has-disabled:cursor-default has-disabled:opacity-55 has-checked:border-primary has-checked:bg-[#e6f1fa] has-checked:shadow-[inset_0_0_0_1px_var(--primary)] has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ring">
      <input type={many ? "checkbox" : "radio"} name={name} checked={checked} disabled={disabled} onChange={onChange} className="size-5 shrink-0 accent-primary outline-none" />
      {children}
    </label>
  );
}
