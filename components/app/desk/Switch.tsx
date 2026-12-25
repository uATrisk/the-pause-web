/** On or off. The button around it says what. */
export function Switch({ on }: { on: boolean }) {
  return (
    <span aria-hidden="true" className={`ml-auto flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 ${on ? "bg-accent" : "bg-[#7d8fa0]"}`}>
      <span className={`size-6 rounded-full bg-white transition-transform duration-200 ${on ? "translate-x-5" : ""}`} />
    </span>
  );
}
