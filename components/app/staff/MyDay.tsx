import type { ClinicianSessionDto } from "@/lib/contracts";
import { formatPlace, formatTime } from "@/lib/format";
import { Standing } from "../desk/Standing";
import { PendingLink } from "../PendingLink";

/** A therapist's sessions of today, in order. The next one is large and blue, with everything to begin it. */
export function MyDay({ sessions, now }: { sessions: ClinicianSessionDto[]; now: string }) {
  const next = sessions.find((s) => s.status === "confirmed" && s.endsAt > now);
  return (
    <ul>
      {sessions.map((s) => {
        const href = `/clinician/sessions/${s.id}`;
        const missing = s.format === "online" && !s.meetingUrl;
        if (s !== next) {
          const over = s.status !== "confirmed" || s.endsAt <= now;
          return (
            <li key={s.id} className={`app-tap mx-(--edge) grid grid-cols-[5rem_1fr] items-baseline gap-x-2 sm:grid-cols-[5.6rem_1fr_auto] border-t py-4 first:border-0 ${over ? "text-muted-foreground" : ""}`}>
              <strong>{formatTime(s.startsAt)}</strong>
              <span className="min-w-0">
                <PendingLink href={href} className="app-open block font-heading text-[1.6rem] leading-tight tracking-[-0.035em] break-words">{s.patientName}</PendingLink>
                <span className="mt-0.5 block text-muted-foreground">{formatPlace(s)}{s.intakeSubmitted && !over && ". Questions answered"}</span>
              </span>
              <span className="col-start-2 empty:hidden max-sm:mt-1 sm:col-start-3">
                {s.status !== "confirmed" ? <Standing status={s.status} /> : over ? <span className="slip">What happened?</span> : missing && <span className="slip">No link yet</span>}
              </span>
            </li>
          );
        }
        return (
          <li key={s.id} className="grid gap-x-2 bg-accent px-(--edge) py-6 text-white sm:grid-cols-[5.6rem_1fr]">
            <strong className="sm:pt-2">{formatTime(s.startsAt)}</strong>
            <div className="min-w-0">
              <p className="font-heading text-[2rem] leading-[1.1] tracking-[-0.04em] break-words min-[1100px]:text-[2.3rem]">{s.patientName}</p>
              <p className="mt-1.5">{formatPlace(s)}{s.intakeSubmitted && ". Questions answered"}</p>
              {missing && <p className="slip mt-2.5">No link yet</p>}
              <PendingLink href={href} className="desk-white relative mt-4 max-sm:w-full">
                {missing ? "Add the link" : "Open the session"}<span className="sr-only">, {s.patientName}</span>
              </PendingLink>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
