import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Details } from "@/components/app/Details";
import { PageHeading } from "@/components/app/PageHeading";
import { PendingLink } from "@/components/app/PendingLink";
import { ClinicianOutcome } from "@/components/app/staff/ClinicianOutcome";
import { primaryButton, textLink } from "@/components/app/styles";
import { PLACE } from "@/components/app/words";
import { formatDate, formatDateTime, formatTime } from "@/lib/format";
import { getClinicianSession, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "Session details — The Pause" };

export default async function SessionPage({ params }: PageProps<"/clinician/sessions/[id]">) {
  await requireRole("clinician");
  // Every call is recorded as a view, so it happens once, here.
  const session = await getClinicianSession((await params).id);
  if (!session) notFound();
  const { intake } = session;
  const answers: [string, string | undefined][] = intake
    ? [
        ["What brings you here", intake.whatBringsYou],
        ["What they hope for", intake.goals],
        ["Earlier support", intake.previousSupport],
      ]
    : [];

  return (
    <>
      <PageHeading wide title={session.patientName}>{session.reference}</PageHeading>
      <div className="mx-auto max-w-6xl px-5 py-6">
        <PendingLink href="/clinician" className={`${textLink} relative inline-flex min-h-11 items-center`}>Back to my schedule</PendingLink>
        <div className="mt-3 grid gap-10 lg:grid-cols-[2fr_3fr] lg:gap-16">
          <div className="space-y-8">
            <section aria-labelledby="session">
              <h2 id="session" className="mb-3 text-2xl">Session</h2>
              <Details
                items={[
                  ["Date", formatDate(session.startsAt)],
                  ["Time", `${formatTime(session.startsAt)} to ${formatTime(session.endsAt)}`],
                  ["Place", PLACE[session.format]],
                  ["Topic", session.topicLabel],
                  ["Patient's city", session.patientCity],
                ]}
              />
              {session.format === "online" &&
                (session.meetingUrl ? (
                  <a href={session.meetingUrl} target="_blank" rel="noopener noreferrer" className={`${primaryButton} mt-5`}>Open session link</a>
                ) : (
                  <p className="mt-5">The session link is not added yet. The coordinator adds it.</p>
                ))}
            </section>
            <ClinicianOutcome bookingId={session.id} status={session.status} startsAt={session.startsAt} now={new Date().toISOString()} />
          </div>
          <section aria-labelledby="answers">
            <h2 id="answers" className="mb-3 text-2xl">Private answers</h2>
            {intake ? (
              <div className="max-w-prose space-y-6">
                {answers.map(([question, answer]) => (
                  <div key={question}>
                    <h3 className="font-sans font-bold">{question}</h3>
                    <p className="mt-1 text-lg leading-relaxed break-words whitespace-pre-wrap">{answer || "Left empty"}</p>
                  </div>
                ))}
                <div>
                  <h3 className="font-sans font-bold">Emergency contact</h3>
                  <p className="mt-1 text-lg">
                    {intake.emergencyContactName},{" "}
                    <a className={textLink} href={`tel:${intake.emergencyContactPhone}`}>{intake.emergencyContactPhone}</a>
                  </p>
                </div>
                <p className="text-sm text-muted-foreground">Sent {formatDateTime(intake.submittedAt)}</p>
              </div>
            ) : (
              <p className="text-muted-foreground">The patient has not answered the private questions yet.</p>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
