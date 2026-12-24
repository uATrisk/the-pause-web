/** How far someone is, as a thin line. Only on phones, and always beside words that say the same. */
export function StepLine({ part }: { part: number }) {
  return (
    <div aria-hidden="true" className="mt-2.5 h-1 w-40 overflow-hidden rounded-full bg-[#10294920] sm:hidden">
      <div className="h-full origin-left rounded-full bg-accent transition-transform duration-300 ease-out" style={{ transform: `scaleX(${part})` }} />
    </div>
  );
}
