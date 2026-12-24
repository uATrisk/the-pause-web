import type { StaffTherapistDto } from "@/lib/contracts";
import { quietButton } from "../styles";

function Mark({ done }: { done: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9.5" className={done ? "fill-primary" : "fill-white"} />
      {done && <path d="m7.8 12.4 2.9 2.9 5.6-6" stroke="#fffefa" strokeWidth="2.2" />}
    </svg>
  );
}

/** What a new therapist still needs, with a tick for each thing that is done. Gone once everything is. */
export function NextSteps({ therapist: { published, hasTimes, loginEmail }, onShow, onTimes, onLogin, askLink }: {
  therapist: StaffTherapistDto;
  onShow: () => void;
  onTimes: () => void;
  onLogin: () => void;
  /** Opens WhatsApp with a message that asks the therapist for their times. Null when they cannot log in. */
  askLink: string | null;
}) {
  const steps = [
    { done: published, was: "On the website", now: "Put on the website", act: onShow },
    { done: hasTimes, was: "Times added", now: "Add free times", act: onTimes },
    { done: loginEmail !== null, was: "Login set", now: "Set a login", act: onLogin },
  ];
  return (
    <section aria-labelledby="next-steps" className="mb-5 app-yellow rounded-3xl px-5 py-4">
      <h2 id="next-steps" className="text-xl">Still to do</h2>
      <ul className="mt-1.5">
        {steps.map(({ done, was, now, act }) => (
          <li key={was} className="flex min-h-11 flex-wrap items-center gap-x-3">
            <Mark done={done} />
            {done ? <span>{was}<span className="sr-only">, done</span></span> : <button type="button" className={quietButton} onClick={act}>{now}</button>}
          </li>
        ))}
      </ul>
      {!hasTimes && askLink && (
        <a className={`${quietButton} ml-9 font-normal`} href={askLink} target="_blank" rel="noopener noreferrer">Or ask them on WhatsApp to add times</a>
      )}
    </section>
  );
}
