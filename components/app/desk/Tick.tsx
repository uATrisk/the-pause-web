/** The clinic's own tick, as if drawn with a pen. */
export function Tick({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={`shrink-0 text-accent ${className}`} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6.5 17.2C9 19.3 11 21.8 12.7 24.3 15.700 17.800 20 11.700 26 7.100" />
    </svg>
  );
}
