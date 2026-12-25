import type { ReactNode } from "react";
import { ChangeSession } from "@/components/app/account/ChangeSession";
import type { PatientBookingDto } from "@/lib/contracts";
import { hoursInWords } from "@/lib/clinic";
import { indiaDate, shortDay } from "@/lib/dates";
import { formatPlace, formatTime } from "@/lib/format";
import { getClinic } from "@/server/queries";
import { CallClinic } from "../CallClinic";
import { LineIcon } from "../LineIcon";
import { PendingLink } from "../PendingLink";
import { Portrait } from "../Portrait";
import { StatusText } from "../StatusText";
import { primaryButton } from "../styles";
import { AddToCalendar } from "./AddToCalendar";
import { BigDay, nameOfDay } from "./DayRow";
import { OpenDialog } from "./OpenDialog";

function With({ booking: b }: { booking: PatientBookingDto }) {
  return (
    <div className="note-with">
      {b.therapist.photoUrl && <Portrait photoUrl={b.therapist.photoUrl} className="w-12" />}
      <p className="min-w-0"><strong className="block break-words">{b.therapist.name}</strong><span className="text-muted-foreground">{formatPlace(b)}</span></p>
    </div>
  );
}

function Paper({ children }: { children: ReactNode }) {
  return <div className="note"><span aria-hidden="true" className="note-tape" />{children}</div>;
}

/** The next session, on a note on the wall: when, with whom, and the three things people do with it. */
export async function NextNote({ booking: b, email, today }: { booking: PatientBookingDto; email: string; today: string }) {
  const clinic = await getClinic();
  const page = `/account/bookings/${b.id}`;
  const until = `${shortDay(indiaDate(b.changesCloseAt))}, ${formatTime(b.changesCloseAt)}`;
  const held = b.status === "held" && b.holdExpiresAt;
  return (
    <Paper>
      <div className="note-top">
        <PendingLink href={page} className="note-when note-open">
          <BigDay date={indiaDate(b.startsAt)} />
          <h2>{nameOfDay(b.startsAt, today, true)}, <span className="block">{formatTime(b.startsAt)}</span></h2>
        </PendingLink>
        <With booking={b} />
        {b.status === "held" && <p className="mt-2"><StatusText status={b.status} /></p>}
        {held && <PendingLink href={page} className={`${primaryButton} relative mt-4`}>Finish paying by {formatTime(b.holdExpiresAt!)}</PendingLink>}
      </div>
      {!held && (
        <div className="note-acts">
          {b.format === "clinic"
            ? <a href={clinic.mapsLink} target="_blank" rel="noopener noreferrer" className="note-act"><LineIcon name="pin" />Directions</a>
            : <PendingLink href={page} className="note-act relative"><LineIcon name="join" />Join</PendingLink>}
          <OpenDialog title="Put it in your calendar" className="note-act" button={<><LineIcon name="calendar" />Calendar</>}>
            <div className="grid gap-3"><AddToCalendar booking={b} email={email} main /></div>
          </OpenDialog>
          <ChangeSession booking={b}>
            {b.canCancel
              ? b.canReschedule ? <>Free to change or cancel until {until}.</> : <>Free to cancel until {until}. <CallClinic before="To change the time again, call us on" />.</>
              : <>Less than {hoursInWords(clinic.changeHours)} to go. <CallClinic before="To change this session, call us on" />.</>}
          </ChangeSession>
        </div>
      )}
    </Paper>
  );
}

/** The session that is on, or about to begin. It takes the place of the next one. */
export async function NowNote({ booking: b, started }: { booking: PatientBookingDto; started: boolean }) {
  const { mapsLink } = await getClinic();
  const page = `/account/bookings/${b.id}`;
  return (
    <section aria-label={started ? "Your session now" : "Your session starts soon"}>
      <Paper>
        <div className="note-top">
          <h2>{started ? "Your session is now" : `Your session starts at ${formatTime(b.startsAt)}`}</h2>
          <p className="mt-1.5">{formatTime(b.startsAt)} to {formatTime(b.endsAt)}</p>
          <With booking={b} />
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-1">
            {b.format === "online" ? <PendingLink href={page} className={`${primaryButton} relative`}>Join session</PendingLink> : (
              <>
                <a href={mapsLink} target="_blank" rel="noopener noreferrer" className={primaryButton}>Open in Google Maps</a>
                <PendingLink href={page} className="relative inline-flex min-h-11 items-center font-bold underline decoration-1 underline-offset-4 max-sm:mx-auto">Details</PendingLink>
              </>
            )}
          </div>
        </div>
      </Paper>
    </section>
  );
}

/** A note without a date: nothing is booked yet. */
export function EmptyNote({ children }: { children: ReactNode }) {
  return <Paper><div className="note-top text-center">{children}</div></Paper>;
}
