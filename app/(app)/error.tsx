"use client";

import Link from "next/link";
import { Logo } from "@/components/site/Logo";
import { PageError } from "@/components/app/PageError";

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <>
      <header className="px-5 md:px-[5.25vw]">
        <Link href="/" prefetch={false} className="flex min-h-16 w-fit items-center md:min-h-22">
          <Logo className="-ml-[3px] h-7 w-auto md:h-[clamp(1.89rem,2.34vw,2.96rem)]" />
        </Link>
      </header>
      <main>
        <PageError retry={retry} />
      </main>
    </>
  );
}
