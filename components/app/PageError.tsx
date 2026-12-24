"use client";

import { Empty } from "./Empty";
import { narrow, primaryButton } from "./styles";

export function PageError({ retry }: { retry: () => void }) {
  return (
    <div className={`${narrow} py-6`} role="alert">
      <Empty sketch="umbrella" title="This page did not load">
        <p>Nothing was changed. Check your internet, then try again.</p>
        <button type="button" onClick={retry} className={`${primaryButton} mt-5`}>Try again</button>
      </Empty>
    </div>
  );
}
