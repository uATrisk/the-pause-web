import type { ActivityDto } from "@/lib/contracts";
import { formatDateTime } from "@/lib/format";

/** What the clinic's record says, in plain words. Used on a booking's page and in the record of changes. */
const WORDS: Record<string, string> = {
  held: "Chose a time and went to pay",
  booked_by_clinic: "Booked by the clinic",
  confirmed: "Booked and paid",
  paid: "Booked and paid",
  paid_too_late: "Paid after the time was gone, so the money goes back",
  expired: "Not paid in time",
  cancelled: "Cancelled",
  rescheduled: "Moved to another time",
  audio_chosen: "Changed to audio only",
  video_chosen: "Changed to video",
  link_set: "Session link saved",
  completed: "Marked as completed",
  no_show: "Marked as did not attend",
  refunded: "Refund finished",
  clinic_payment_added: "Payment at the clinic written down",
  clinic_payment_removed: "Payment at the clinic removed",
  money_downloaded: "Money report downloaded",
  patient_changed: "Patient’s details changed",
  settings_changed: "Clinic settings changed",
  topic_added: "Topic added",
  topic_renamed: "Topic renamed",
  topic_hidden: "Topic removed",
  topic_shown: "Topic put back",
  topic_deleted: "Topic deleted",
  topic_moved: "Topic moved",
  times_added: "Free times added",
  time_removed: "Free time removed",
  time_changed: "Free time moved",
  form_invited: "Therapist invited",
  form_returned: "Asked a new therapist for a change",
  form_closed: "Invitation removed or form declined",
  therapist_added: "Therapist added",
  therapist_approved: "New therapist approved",
  therapist_changed: "Profile or fees changed",
  therapist_shown: "Put on the website",
  therapist_hidden: "Taken off the website",
  therapist_made_test: "Made a test profile",
  therapist_made_real: "Made a real profile",
  therapist_login_set: "Login set",
  therapist_login_removed: "Login removed",
  therapist_edit_approved: "Changed profile approved",
  therapist_edit_returned: "Changed profile sent back",
  bookings_listed: "Looked at bookings",
  booking_viewed: "Opened a booking",
  session_viewed: "Opened a session and its private answers",
  patients_listed: "Looked at the patient list",
  patients_searched: "Searched for a patient",
  patient_viewed: "Opened a patient",
};

export const happened = (kind: string) => WORDS[kind] ?? kind.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());

export function moved({ from, to }: Pick<ActivityDto, "from" | "to">) {
  return from && to ? `${formatDateTime(from)}, to ${formatDateTime(to)}` : null;
}
