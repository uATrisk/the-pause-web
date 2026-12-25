import type { PatientBookingDto } from "@/lib/contracts";
import { googleCalendarLink } from "@/lib/calendar";
import { appUrl } from "@/server/core/env";
import { getClinic } from "@/server/queries";
import { outlineButton, primaryButton } from "../styles";

/**
 * Google Calendar opens with everything filled in, for the account of the email they booked with. They only tap Save.
 * Every other calendar gets a file. An iPhone opens it by itself, so it must not be marked as a download.
 */
export async function AddToCalendar({ booking: b, email, main = false }: {
  booking: PatientBookingDto;
  email: string;
  /** The first thing to do on this page. */
  main?: boolean;
}) {
  const clinic = await getClinic();
  return (
    <>
      <a href={googleCalendarLink(b, clinic.address, `${appUrl()}/account`, email)} className={main ? primaryButton : outlineButton} target="_blank" rel="noopener noreferrer">
        Add to Google Calendar
      </a>
      <a href={`/account/bookings/${b.id}/calendar`} type="text/calendar" className={outlineButton}>Add to another calendar</a>
    </>
  );
}
