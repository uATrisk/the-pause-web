import type { ReactNode } from "react";

/** One large single-choice row. */
export function Choice({ name, checked, onChange, children }: {
  name: string;
  checked: boolean;
  onChange: () => void;
  children: ReactNode;
}) {
  return (
    <label className="flex min-h-16 cursor-pointer items-center gap-4 rounded-2xl border border-[#7d8fa0] bg-white px-4 py-3 transition-[color,background-color,border-color,scale] duration-200 max-sm:active:scale-[0.985] hover:bg-[#f3f8fc] has-checked:border-primary has-checked:bg-[#e6f1fa] has-checked:shadow-[inset_0_0_0_1px_var(--primary)] has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ring">
      <input type="radio" name={name} checked={checked} onChange={onChange} className="size-5 shrink-0 accent-primary outline-none" />
      {children}
    </label>
  );
}
