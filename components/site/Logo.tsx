/** The Pause's name logo. "on-navy" is the light version for dark backgrounds. */
export function Logo({ tone = "colour", className }: { tone?: "colour" | "on-navy"; className?: string }) {
  return <img src={`/brand/logo-${tone}.svg`} alt="The Pause" width={1010} height={204} className={className} />;
}
