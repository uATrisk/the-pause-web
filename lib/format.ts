const ZONE = "Asia/Kolkata";

export function formatFee(paise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency", currency: "INR", minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
  }).format(paise / 100);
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

export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: ZONE, hour: "numeric", minute: "2-digit", hour12: true,
  })
    .format(new Date(iso))
    .replace(/\u202f/g, " ")
    .replace(/\b(am|pm)\b/gi, (m) => m.toLowerCase());
}

export function formatDateTime(iso: string): string {
  return `${formatDate(iso)}, ${formatTime(iso)}`;
}
