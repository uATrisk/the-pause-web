"use client";

import { useRouter } from "next/navigation";
import { EmailLogin } from "./EmailLogin";
import { RememberLogin } from "./RememberLogin";
import { HOME } from "./words";

export function LoginForm({ next }: { next: string | null }) {
  const router = useRouter();
  return (
    <>
      <RememberLogin role={null} />
      <EmailLogin onDone={(role) => router.replace(next ?? HOME[role])} />
    </>
  );
}
