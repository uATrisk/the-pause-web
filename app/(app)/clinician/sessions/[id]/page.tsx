import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Details } from "@/components/app/Details";
import { BackLink } from "@/components/app/BackLink";
import { Panel } from "@/components/app/desk/Panel";
import { PageHeading } from "@/components/app/PageHeading";
import { MeetingLink } from "@/components/app/staff/MeetingLink";
import { ClinicianOutcome } from "@/components/app/staff/ClinicianOutcome";
import { textLink, wide } from "@/components/app/styles";
import { formatDate, formatDateTime, formatPhone, formatPlace, formatTime } from "@/lib/format";
import { getClinicianSession, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "Session · The Pause" };

export default async function SessionPage({ params }: PageProps<"/clinician/sessions/[id]">) {
  await requireRole("clinician");
  // Every call is recorded as a view, so it happens once, here.
  const session = await getClinicianSession((await params).id);
  if (!session) notFound();
  const { intake, topics, ownWords } = session;
  const answers: [string, string | undefined][] = intake
    ? [
        ["What brings you here", intake.whatBringsYou],
        ["What they hope for", intake.goals],
        ["Earlier support", intake.previousSupport],
      ]
    : [];

  return (
    <>
      <PageHeading wide title={session.patientName} back={<BackLink href="/clinician" name="Back to my schedule">My schedule</BackLink>}>{session.reference}</PageHeading>
      <div className={`${wide} grid gap-5 pb-10 sm:pt-3 min-[1100px]:grid-cols-[2fr_3fr] min-[1100px]:items-start`}>
        <div className="grid min-w-0 gap-5">
          <Panel id="session" title="Session">
            <Details
              items={[
                ["Date", formatDate(session.startsAt)],
                ["Time", `${formatTime(session.startsAt)} to ${formatTime(session.endsAt)}`],
                ["Where", formatPlace(session)],
                ...(session.format === "online" ? [["Patient’s city", session.patientCity || "Asked when they join"] as [string, string]] : []),
                ["Earlier sessions", session.earlier.last ? `${session.earlier.count}, last on ${formatDate(session.earlier.last)}` : "None"],
              ]}
            />
          </Panel>
          {session.format === "online" && session.status === "confirmed" && <MeetingLink own booking={session} />}
          <ClinicianOutcome bookingId={session.id} status={session.status} startsAt={session.startsAt} now={new Date().toISOString()} />
        </div>
        <div className="grid min-w-0 gap-5">
          <Panel id="topics" title="What they want to talk about">
            <ul className="space-y-1 text-lg">{topics.map((topic) => <li key={topic} className="break-words">{topic}</li>)}</ul>
            {ownWords && (
              <div className="mt-4 border-t pt-4">
                <h3 className="font-sans font-bold tracking-normal">In their own words</h3>
                <p className="mt-1 max-w-prose text-lg leading-relaxed break-words whitespace-pre-wrap">{ownWords}</p>
              </div>
            )}
          </Panel>
          <Panel id="answers" title="Private answers">
            {intake ? (
              <div className="max-w-prose space-y-6">
                {answers.map(([question, answer]) => (
                  <div key={question}>
                    <h3 className="font-sans font-bold tracking-normal">{question}</h3>
                    <p className={answer ? "mt-1 text-lg leading-relaxed break-words whitespace-pre-wrap" : "mt-1 text-muted-foreground"}>{answer || "Left empty"}</p>
                  </div>
                ))}
                <div>
                  <h3 className="font-sans font-bold tracking-normal">Emergency contact</h3>
                  {intake.emergencyContactName || intake.emergencyContactPhone ? (
                    <p className="mt-1 text-lg break-words">
                      {[intake.emergencyContactName, intake.emergencyContactPhone && <a key="tel" className={textLink} href={`tel:${intake.emergencyContactPhone}`}>{formatPhone(intake.emergencyContactPhone)}</a>]
                        .filter(Boolean).map((part, i) => <span key={i}>{i > 0 && ", "}{part}</span>)}
                    </p>
                  ) : <p className="mt-1 text-muted-foreground">Left empty</p>}
                </div>
                <p className="text-sm text-muted-foreground">Sent {formatDateTime(intake.submittedAt)}</p>
              </div>
            ) : (
              <p className="text-muted-foreground">Not answered yet. These questions are optional for patients.</p>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
