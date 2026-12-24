import type { StaffTherapistDto } from "@/lib/contracts";

/** Only what is unusual about a therapist. A real one on the website needs no words. */
export function TherapistTag({ therapist: { bookable, isDemo } }: { therapist: StaffTherapistDto }) {
  const text = [!bookable && "Hidden", isDemo && "Test profile"].filter(Boolean).join(", ");
  return text ? <span className="block text-muted-foreground">{text}</span> : null;
}
