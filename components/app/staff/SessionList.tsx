import type { ClinicianSessionDto } from "@/lib/contracts";
import { formatTime } from "@/lib/format";
import { PendingLink } from "../PendingLink";
import { StatusTag } from "../StatusTag";
import { PLACE } from "../words";

export function SessionList({ sessions }: { sessions: ClinicianSessionDto[] }) {
  return (
    <ul className="divide-y">
      {sessions.map((s) => (
        <li key={s.id} className="grid grid-cols-[5.5rem_1fr] gap-x-3 gap-y-0.5 py-3 lg:grid-cols-[6rem_1.4fr_1fr_1.3fr_10rem] lg:items-center lg:gap-x-5">
          <span className="font-bold max-lg:row-span-4 max-lg:pt-2.5">{formatTime(s.startsAt)}</span>
          <PendingLink href={`/clinician/sessions/${s.id}`} className="flex min-h-11 items-center font-bold break-words text-accent underline underline-offset-4 hover:no-underline">
            {s.patientName}
          </PendingLink>
          <span>{PLACE[s.format]}{s.format === "online" && s.status === "confirmed" && !s.meetingUrl && ", no link yet"}</span>
          <span className="text-muted-foreground">Private questions: {s.intakeSubmitted ? "answered" : "not answered"}</span>
          <span className="max-lg:pt-1.5"><StatusTag status={s.status} /></span>
        </li>
      ))}
    </ul>
  );
}
