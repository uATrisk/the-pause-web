import type { SessionFormat } from "./contracts";

const stamp = (iso: string) => iso.replace(/[-:]/g, "").replace(/\.\d+/, "");
const safe = (text: string) => text.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");

/** Lines longer than 75 bytes continue on the next line, after a space. Letters are never cut in half. */
function fold(line: string) {
  const bytes = (text: string) => new TextEncoder().encode(text).length;
  const parts = [""];
  for (const letter of line) {
    if (bytes(parts[parts.length - 1] + letter) > 73) parts.push("");
    parts[parts.length - 1] += letter;
  }
  return parts.join("\r\n ");
}

interface Entry { id: string; reference: string; startsAt: string; endsAt: string; format: SessionFormat }

/** An entry that a calendar can change or take away later, because it came from the clinic by email. */
export interface Invite {
  method: "REQUEST" | "CANCEL";
  from: string;
  to: string;
  /** Goes up each time the session moves, so the newest news wins. */
  sequence: number;
}

/**
 * A calendar entry with a reminder one hour before. Other people may see the calendar, so it
 * says only "Appointment": not the therapist, the topic or the private link.
 */
export function calendarEntry(b: Entry, clinic: string, page: string, now: string, invite?: Invite): string {
  const cancelled = invite?.method === "CANCEL";
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//The Pause//Booking//EN", "CALSCALE:GREGORIAN", `METHOD:${invite?.method ?? "PUBLISH"}`, "BEGIN:VEVENT",
    `UID:${b.id}@the-pause`, `DTSTAMP:${stamp(now)}`, `DTSTART:${stamp(b.startsAt)}`, `DTEND:${stamp(b.endsAt)}`,
    "SUMMARY:Appointment", `LOCATION:${safe(b.format === "clinic" ? clinic : "Online")}`, `DESCRIPTION:${safe(`${b.reference}\n${page}`)}`,
    ...(invite ? [
      `SEQUENCE:${invite.sequence}`, `STATUS:${cancelled ? "CANCELLED" : "CONFIRMED"}`, `ORGANIZER:mailto:${invite.from}`,
      `ATTENDEE;ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=FALSE:mailto:${invite.to}`,
    ] : []),
    ...(cancelled ? [] : ["BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Appointment", "TRIGGER:-PT1H", "END:VALARM"]),
    "END:VEVENT", "END:VCALENDAR", "",
  ].map(fold).join("\r\n");
}

/**
 * Google Calendar with everything filled in. `authuser` opens it with the account of the email they booked with,
 * when that account is signed in on this device. They only tap Save.
 */
export function googleCalendarLink(b: Entry, clinic: string, page: string, email: string): string {
  const query = new URLSearchParams({
    action: "TEMPLATE", text: "Appointment", dates: `${stamp(b.startsAt)}/${stamp(b.endsAt)}`, ctz: "Asia/Kolkata",
    location: b.format === "clinic" ? clinic : "Online", details: `${b.reference}\n${page}`, authuser: email,
  });
  return `https://calendar.google.com/calendar/render?${query}`;
}
