import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/app/AppShell";
import { LoginForm } from "@/components/app/LoginForm";
import { PageHeading } from "@/components/app/PageHeading";
import { narrow } from "@/components/app/styles";
import { HOME } from "@/components/app/words";
import { safeNext } from "@/lib/safe-next";
import { getCurrentUser } from "@/server/queries";

export const metadata: Metadata = { title: "Log in — The Pause" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const next = safeNext((await searchParams).next);
  const user = await getCurrentUser();
  if (user) redirect(next ?? HOME[user.role]);
  return (
    <AppShell role={null}>
      <PageHeading title="Log in" sketch="door">See your sessions or manage your work.</PageHeading>
      <div className={`${narrow} pt-5 pb-14`}><LoginForm next={next} /></div>
    </AppShell>
  );
}
