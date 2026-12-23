"use client";

import { Empty } from "./Empty";
import { primaryButton } from "./styles";

export function PageError({ retry }: { retry: () => void }) {
  return (
    <div className="mx-auto max-w-[42.5rem] px-5 py-10" role="alert">
      <Empty sketch="rain" title="This page did not load">
        <p>Nothing was changed. Check your internet, then try again.</p>
        <button type="button" onClick={retry} className={`${primaryButton} mt-5`}>Try again</button>
      </Empty>
    </div>
  );
}
