import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/components/app/AppShell";
import { CallClinic } from "@/components/app/CallClinic";
import { JoinForm } from "@/components/app/join/JoinForm";
import { PageHeading } from "@/components/app/PageHeading";
import { narrow, primaryButton } from "@/components/app/styles";
import { getOpenApplication } from "@/server/queries";

export const metadata: Metadata = { title: "Come and join us · Therapist form for The Pause" };

/** The private form for a new therapist. The link is the key, so nobody logs in. Afterwards it says how far the clinic is. */
export default async function JoinPage({ params }: PageProps<"/join/[token]">) {
  const { token } = await params;
  const application = await getOpenApplication(token);
  return (
    <AppShell role={null} bar={false}>
      {application?.status === "approved" ? (
        <>
          <PageHeading title="You’re approved" sketch="flower-open">
            {application.hasLogin ? "Log in with the email you gave us, then add the times you’re free." : "The clinic will tell you when your login is ready."}
          </PageHeading>
          <div className={`${narrow} sm:pt-4 pb-14`}>
            {application.hasLogin && <Link href="/login" prefetch={false} className={primaryButton}>Log in</Link>}
          </div>
        </>
      ) : application ? <JoinForm token={token} start={application} /> : (
        <>
          <PageHeading title="This link has stopped working" sketch="door" />
          <p className={`${narrow} sm:pt-3 pb-14 text-lg`}><CallClinic before="Ask the clinic for a new one, on" />.</p>
        </>
      )}
    </AppShell>
  );
}
