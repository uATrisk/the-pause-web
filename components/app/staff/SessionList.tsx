import type { ClinicianSessionDto } from "@/lib/contracts";
import { formatTime } from "@/lib/format";
import { PendingLink } from "../PendingLink";
import { StatusTag } from "../StatusTag";
import { tapLink } from "../styles";
import { PLACE } from "../words";
import { STATUS_CELL } from "./BookingList";

export function SessionList({ sessions }: { sessions: ClinicianSessionDto[] }) {
  return (
    <ul className="divide-y">
      {sessions.map((s) => (
        <li key={s.id} className="grid grid-cols-[5rem_1fr] gap-x-3 gap-y-0.5 py-2.5 min-[380px]:grid-cols-[5rem_1fr_auto] lg:grid-cols-[6rem_1.4fr_1fr_1.3fr_10rem] lg:items-center lg:gap-x-5">
          <span className="font-bold max-lg:row-span-4 max-lg:pt-2.5">{formatTime(s.startsAt)}</span>
          <PendingLink href={`/clinician/sessions/${s.id}`} className={`${tapLink} break-words`}>
            {s.patientName}
          </PendingLink>
          <span className="max-lg:col-start-2 max-lg:col-end-[-1]">{PLACE[s.format]}{s.format === "online" && s.status === "confirmed" && !s.meetingUrl && ", no link yet"}</span>
          <span className="text-muted-foreground max-lg:col-start-2 max-lg:col-end-[-1]">Private questions: {s.intakeSubmitted ? "answered" : "not answered"}</span>
          <span className={STATUS_CELL}><StatusTag status={s.status} /></span>
        </li>
      ))}
    </ul>
  );
}
