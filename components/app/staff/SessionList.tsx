import type { ClinicianSessionDto } from "@/lib/contracts";
import { formatPlace, formatTime } from "@/lib/format";
import { PendingLink } from "../PendingLink";
import { StatusText } from "../StatusText";
import { tapLink } from "../styles";
import { STATUS_CELL } from "./BookingList";

export function SessionList({ sessions }: { sessions: ClinicianSessionDto[] }) {
  return (
    <ul className="app-list divide-y">
      {sessions.map((s) => (
        <li key={s.id} className="app-tap grid grid-cols-[5rem_1fr] gap-x-3 gap-y-0.5 py-3 sm:py-2.5 min-[380px]:grid-cols-[5rem_1fr_auto] lg:grid-cols-[6rem_1.4fr_1fr_1.3fr_10rem] lg:items-center lg:gap-x-5">
          <span className="font-bold max-lg:row-span-4 sm:max-lg:pt-2.5">{formatTime(s.startsAt)}</span>
          <PendingLink href={`/clinician/sessions/${s.id}`} className={`${tapLink} app-open break-words max-sm:min-h-0`}>
            {s.patientName}
          </PendingLink>
          <span className="max-lg:col-start-2 max-lg:col-end-[-1]">{formatPlace(s)}{s.format === "online" && s.status === "confirmed" && !s.meetingUrl && ", no link yet"}</span>
          <span className="text-muted-foreground max-lg:col-start-2 max-lg:col-end-[-1]">{s.intakeSubmitted && "Questions answered"}</span>
          <span className={STATUS_CELL}>{s.status !== "confirmed" && <StatusText status={s.status} />}</span>
        </li>
      ))}
    </ul>
  );
}
