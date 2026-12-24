import type { ReactNode } from "react";

const TONES = {
  error: "border-destructive bg-[#fdeeec]",
  success: "border-[#2f7a55] bg-[#e4f3ea]",
  info: "border-[#5584a8] bg-secondary",
};

/** A message the person needs to read now. Screen readers announce it. */
export function Notice({ tone, children }: { tone: keyof typeof TONES; children: ReactNode }) {
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-lg border-l-4 px-4 py-3 ${TONES[tone]}`}>
      {children}
    </div>
  );
}

export function FieldError({ id, children }: { id: string; children?: string }) {
  if (!children) return null;
  return (
    <p id={id} className="mt-1.5 font-bold text-destructive">
      {children}
    </p>
  );
}
