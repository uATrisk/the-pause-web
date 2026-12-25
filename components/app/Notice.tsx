import type { ReactNode } from "react";

const TONES = {
  error: "bg-[#f8e3dc]",
  success: "bg-secondary",
  info: "bg-secondary",
};

/** A message the person needs to read now. Screen readers announce it. */
export function Notice({ tone, children }: { tone: keyof typeof TONES; children: ReactNode }) {
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`app-notice rounded-2xl px-4 py-3 ${TONES[tone]}`}>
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
