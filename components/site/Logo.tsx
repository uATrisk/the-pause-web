/** The Pause's name logo. "on-navy" is the light version for dark backgrounds. */
export function Logo({ tone = "colour", className }: { tone?: "colour" | "on-navy"; className?: string }) {
  return (
    <img
      src={`/brand/logo-${tone}.svg`}
      alt="The Pause"
      width={1010}
      height={204}
      className={className}
      // Only footers use the light logo. Without this, pages that never show it still download it early,
      // because every page also carries its "not found" version, footer included.
      loading={tone === "on-navy" ? "lazy" : undefined}
    />
  );
}
