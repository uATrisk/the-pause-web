import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/app/AppShell";
import { LoginForm } from "@/components/app/LoginForm";
import { Ink } from "@/components/app/Ink";
import { HOME } from "@/components/app/words";
import { safeNext } from "@/lib/safe-next";
import { getCurrentUser } from "@/server/queries";

export const metadata: Metadata = { title: "Come on in · Log in to The Pause" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const next = safeNext((await searchParams).next);
  const user = await getCurrentUser();
  if (user) redirect(next ?? HOME[user.role]);
  return (
    <AppShell role={null}>
      {/* On a laptop the form and the open door stand together. On a phone the door is small, beside the title. */}
      <div className="mx-auto grid max-w-[42.5rem] items-center gap-x-20 px-5 pt-4 pb-14 sm:pt-6 md:max-w-4xl md:grid-cols-[minmax(0,1fr)_21rem] md:pt-14">
        <div>
          <div className="flex items-start justify-between gap-5">
            <h1 tabIndex={-1} className="text-[clamp(2rem,9.2vw,2.25rem)] leading-[1.08] md:text-[3.25rem] md:leading-[1.06]">Log in</h1>
            <Ink name="door" className="-mt-2 h-24 w-auto md:hidden" />
          </div>
          <p className="mt-2 max-w-[13ch] font-heading text-xl tracking-[-0.03em] text-accent max-md:-mt-7 md:mt-3 md:max-w-none md:text-2xl">The door’s open. Come on in.</p>
          <div className="mt-6 md:mt-8"><LoginForm next={next} /></div>
        </div>
        <Ink name="door" className="hidden h-auto w-full md:block" />
      </div>
    </AppShell>
  );
}
