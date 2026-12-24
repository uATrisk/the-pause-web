import type { Metadata } from "next";
import { AppShell } from "@/components/app/AppShell";
import { CallClinic } from "@/components/app/CallClinic";
import { JoinForm } from "@/components/app/join/JoinForm";
import { PageHeading } from "@/components/app/PageHeading";
import { narrow } from "@/components/app/styles";
import { getOpenApplication } from "@/server/queries";

export const metadata: Metadata = { title: "Your profile — The Pause" };

/** The private form for a new therapist. The link is the key, so nobody logs in. */
export default async function JoinPage({ params }: PageProps<"/join/[token]">) {
  const { token } = await params;
  const application = await getOpenApplication(token);
  return (
    <AppShell role={null}>
      {application ? <JoinForm token={token} start={application} /> : (
        <>
          <PageHeading title="This link has stopped working" sketch="door" />
          <p className={`${narrow} pt-3 pb-14 text-lg`}><CallClinic before="Ask the clinic for a new one, on" />.</p>
        </>
      )}
    </AppShell>
  );
}
