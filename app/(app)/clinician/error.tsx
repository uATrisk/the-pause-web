"use client";

import { PageError } from "@/components/app/PageError";

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return <PageError retry={retry} />;
}
