export type LabelIconKind =
  | "where"
  | "session-length"
  | "fee"
  | "registration"
  | "evening-availability"
  | "how-to-pay"
  | "cancellation"
  | "location";

const LABEL_SYMBOLS: Record<LabelIconKind, string> = {
  where: "#window",
  "session-length": "#clock",
  fee: "#rupee",
  registration: "#notebook",
  "evening-availability": "#moon",
  "how-to-pay": "#rupee",
  cancellation: "#calendar-sketch",
  location: "#pin",
};

interface LabelIconProps {
  kind: LabelIconKind;
  className?: string;
}

export function LabelIcon({ kind, className }: LabelIconProps) {
  return (
    <svg
      className={className ? `sketch-icon ${className}` : "sketch-icon"}
      aria-hidden="true"
      viewBox="0 0 100 100"
    >
      <use href={LABEL_SYMBOLS[kind]} />
    </svg>
  );
}
