"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { ApplicationDto, StaffTherapistDto, TopicDto } from "@/lib/contracts";
import { approveApplication } from "@/server/actions/applications";
import { addTherapist, changeTherapist } from "@/server/actions/therapists";
import { ActionError, type Failure } from "../ActionError";
import { Check } from "../booking/Check";
import { Notice } from "../Notice";
import { PendingLink } from "../PendingLink";
import { primaryButton, quietButton } from "../styles";
import { useAction } from "../useAction";
import { ProfileSummary } from "./ProfileSummary";
import { PhotoField, SessionFields, TextField, TopicsField, useProfile } from "./ProfileFields";

/** Adds a therapist, changes one, or approves the form that a new therapist sent. */
export function TherapistForm({ topics, therapist, application, codesReachEveryone = true, testsStepAside = false }: {
  topics: TopicDto[];
  therapist?: StaffTherapistDto;
  application?: ApplicationDto;
  /** false while the clinic has no domain for its emails. */
  codesReachEveryone?: boolean;
  /** Showing a real therapist takes the test profiles off the website. */
  testsStepAside?: boolean;
}) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const { pending, run } = useAction();
  const profile = useProfile(
    therapist ?? application?.draft ?? {},
    therapist ? therapist.photoUrl : application?.photo ? `data:image/jpeg;base64,${application.photo}` : null,
  );
  const [isDemo, setIsDemo] = useState(false);
  const [show, setShow] = useState(false);
  const [error, setError] = useState<Failure | null>(null);
  const [saved, setSaved] = useState(false);
  /** A form that a therapist sent is read first, and opened only to change something. */
  const [changing, setChanging] = useState(!application);
  const wrong = error?.fields ?? {};

  useEffect(() => {
    if (error?.fields) form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [error]);

  async function save(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const input = profile.input();
    const result = await run(() => {
      if (therapist) return changeTherapist({ id: therapist.id, therapist: input });
      if (application) return approveApplication({ id: application.id, therapist: input, email: profile.typed.email, isDemo, show });
      return addTherapist({ therapist: input, isDemo });
    });
    if (!result) return;
    if (!result.ok) {
      if (result.error.fields) setChanging(true);
      return setError(result.error);
    }
    setSaved(true);
    router.push(`/coordinator/therapists/${result.data.id}`);
  }

  const busy = pending || saved;
  const words = therapist ? "Save changes" : application ? "Approve" : "Add therapist";
  const shared = { profile, wrong };
  return (
    <form ref={form} onSubmit={save} noValidate className="space-y-5">
      {changing ? (
        <>
          <PhotoField profile={profile} error={wrong.photo} />
          <TextField {...shared} name="name" title="Name" />
          <TextField {...shared} name="title" title="Job title" />
          <TextField {...shared} name="qualifications" title="Qualifications" />
          <TextField {...shared} name="registration" title="Registration number (optional)" />
          <TextField {...shared} name="bio" title="About" kind="area" />
          <TextField {...shared} name="languages" title="Languages" help="Such as English and Hindi" />
          <TopicsField {...shared} topics={topics} />
          <SessionFields {...shared} />
          {application && (
            <TextField {...shared} name="email" title="Login email" kind="email" help="It opens their sessions and their patients’ private answers. Empty for no login yet." />
          )}
        </>
      ) : (
        <div>
          <ProfileSummary profile={profile} topics={topics} />
          <button type="button" className={`${quietButton} mt-2`} onClick={() => setChanging(true)}>Change something</button>
        </div>
      )}
      {application && !codesReachEveryone && <Notice tone="info">For now, login codes only reach the owner of the clinic’s email account.</Notice>}
      {!therapist && (
        <div>
          {application && (
            <Check id="show" checked={show} onChange={setShow}>
              Put on the website now{show && testsStepAside && !isDemo && ". The test profiles will be hidden."}
            </Check>
          )}
          <Check id="isDemo" checked={isDemo} onChange={setIsDemo}>Test profile, not a real person</Check>
        </div>
      )}
      {!error?.fields && <ActionError error={error} />}
      <button className={`${primaryButton} max-sm:w-full`} disabled={busy}>{busy ? "Saving…" : words}</button>
      {therapist && <PendingLink href={`/coordinator/therapists/${therapist.id}`} className={`${quietButton} relative max-sm:w-full max-sm:justify-center sm:ml-5`}>Cancel</PendingLink>}
    </form>
  );
}
