import type { PatientBookingDto } from "@/lib/contracts";
import { PendingLink } from "../PendingLink";
import { outlineButton } from "../styles";

/** An invitation, never a task: every question can be left out. */
export function QuestionsCard({ booking: b }: { booking: PatientBookingDto }) {
  return (
    <section aria-labelledby="questions" className="rounded-2xl border border-line bg-white px-5 py-5 sm:px-6">
      <h2 id="questions" className="text-xl leading-snug">Questions before your session <span className="font-sans text-base tracking-normal text-muted-foreground">(optional)</span></h2>
      <p className="mt-1 mb-4 text-muted-foreground">
        {b.intakeSubmitted ? "Your therapist has your answers." : "Answer them, or simply talk about it when you meet."} Only your therapist reads them.
      </p>
      <PendingLink href={`/account/bookings/${b.id}/intake`} className={`${outlineButton} relative`}>
        {b.intakeSubmitted ? "Change my answers" : "See the questions"}
      </PendingLink>
    </section>
  );
}
