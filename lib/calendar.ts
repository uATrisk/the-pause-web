import type { PatientBookingDto } from "./contracts";

const stamp = (iso: string) => iso.replace(/[-:]/g, "").replace(/\.\d+/, "");
const safe = (text: string) => text.replace(/[\\;,]/g, "\\$&").replace(/\n/g, "\\n");
/** Lines longer than 75 bytes continue on the next line, after a space. All our text is plain letters. */
const fold = (line: string) => line.replace(/(.{73})(?=.)/g, "$1\r\n ");

/**
 * A calendar entry with a reminder one hour before. Other people may see the calendar, so it
 * says only "Appointment": not the therapist, the topic or the private link.
 */
export function calendarEntry(
  b: Pick<PatientBookingDto, "id" | "reference" | "startsAt" | "endsAt" | "format">, clinic: string, page: string, now: string,
): string {
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//The Pause//Booking//EN", "BEGIN:VEVENT",
    `UID:${b.id}@the-pause`, `DTSTAMP:${stamp(now)}`, `DTSTART:${stamp(b.startsAt)}`, `DTEND:${stamp(b.endsAt)}`,
    "SUMMARY:Appointment", `LOCATION:${safe(b.format === "clinic" ? clinic : "Online")}`, `DESCRIPTION:${safe(`${b.reference}\n${page}`)}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Appointment", "TRIGGER:-PT1H", "END:VALARM", "END:VEVENT", "END:VCALENDAR", "",
  ].map(fold).join("\r\n");
}
