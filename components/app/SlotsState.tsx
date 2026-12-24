import { Empty } from "./Empty";
import { outlineButton } from "./styles";

export function SlotsLoading() {
  return (
    <div className="min-h-72">
      <p role="status" className="py-6 text-muted-foreground max-sm:sr-only">Finding open times…</p>
      {/* On a phone, the shape of what is coming. */}
      <div aria-hidden="true" className="grid grid-cols-2 gap-2 pt-2 motion-safe:animate-pulse sm:hidden">
        {Array.from({ length: 6 }, (_, i) => <span key={i} className={`rounded-2xl bg-[#10294912] ${i < 2 ? "col-span-2 mb-1 h-19" : "h-12"}`} />)}
      </div>
    </div>
  );
}

export function SlotsError({ retry }: { retry: () => void }) {
  return (
    <Empty sketch="umbrella" title="The times did not load">
      <p role="alert">Check your internet, then try again.</p>
      <button type="button" className={`${outlineButton} mt-4`} onClick={retry}>Try again</button>
    </Empty>
  );
}
