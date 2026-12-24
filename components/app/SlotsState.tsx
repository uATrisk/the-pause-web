import { Empty } from "./Empty";
import { outlineButton } from "./styles";

export function SlotsLoading() {
  return <p role="status" className="min-h-72 py-6 text-muted-foreground">Finding open times…</p>;
}

export function SlotsError({ retry }: { retry: () => void }) {
  return (
    <Empty sketch="umbrella" title="The times did not load">
      <p role="alert">Check your internet, then try again.</p>
      <button type="button" className={`${outlineButton} mt-4`} onClick={retry}>Try again</button>
    </Empty>
  );
}
