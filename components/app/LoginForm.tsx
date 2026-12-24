"use client";

import { useRouter } from "next/navigation";
import { EmailLogin } from "./EmailLogin";
import { HOME } from "./words";

export function LoginForm({ next }: { next: string | null }) {
  const router = useRouter();
  return <EmailLogin remember onDone={(role) => router.replace(next ?? HOME[role])} />;
}
