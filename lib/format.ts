import type { SessionFormat, TherapistDto } from "./contracts";
const ZONE = "Asia/Kolkata";

export function formatFee(paise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency", currency: "INR", minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
  }).format(paise / 100);
}

/** +919876543210 as +91 98765 43210. */
export function formatPhone(phone: string): string {
  return phone.replace(/^\+91(\d{5})(\d{5})$/, "+91 $1 $2");
}

export function formatDate(iso: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-IN", {
      timeZone: ZONE, weekday: "short", day: "numeric", month: "short", year: "numeric",
    })
      .formatToParts(new Date(iso))
      .map((p) => [p.type, p.value]),
  );
  return `${parts.weekday}, ${parts.day} ${parts.month}, ${parts.year}`;
}

/** With a space that never breaks, so "am" does not end up alone on the next line. */
export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: ZONE, hour: "numeric", minute: "2-digit", hour12: true,
  })
    .format(new Date(iso))
    .replace(/\s?\b(am|pm)\b/gi, (_, half: string) => `\u00a0${half.toLowerCase()}`);
}

/** 19:15 as 7:15 pm. */
export function formatClock(time: string): string {
  return formatTime(`2026-01-01T${time}:00+05:30`);
}

export function formatDateTime(iso: string): string {
  return `${formatDate(iso)}, ${formatTime(iso)}`;
}

/** Where a booked session happens, and for an online one, whether cameras are used. */
export function formatPlace({ format, audioOnly }: { format: SessionFormat; audioOnly: boolean }): string {
  if (format === "clinic") return "At the clinic";
  return audioOnly ? "Online, audio only" : "Online, video";
}

/** One therapist's fees in a line. One amount when both kinds of session cost the same. */
export function feeText({ feeClinicPaise, feeOnlinePaise }: Pick<TherapistDto, "feeClinicPaise" | "feeOnlinePaise">): string {
  if (feeClinicPaise === null) return feeOnlinePaise === null ? "" : `${formatFee(feeOnlinePaise)} online`;
  if (feeOnlinePaise === null || feeOnlinePaise === feeClinicPaise) return formatFee(feeClinicPaise);
  return `${formatFee(feeClinicPaise)} at the clinic, ${formatFee(feeOnlinePaise)} online`;
}
