"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { MyProfileDto, MyProfileInput } from "@/lib/contracts";
import { dayMonth, indiaDate } from "@/lib/dates";
import { feeText } from "@/lib/format";
import { sendMyProfile, withdrawMyProfile } from "@/server/actions/clinician";
import { ActionError, type Failure } from "../ActionError";
import { Panel } from "../desk/Panel";
import { Details } from "../Details";
import { Dialog } from "../Dialog";
import { Notice } from "../Notice";
import { Portrait } from "../Portrait";
import { outlineButton, primaryButton, tapLink } from "../styles";
import { useAction } from "../useAction";
import { ProfileChanges } from "./ProfileChanges";
import { LanguagesField, PhotoField, TextField, TopicsField, useProfile } from "./ProfileFields";

/** A therapist's own profile. What they change waits for the clinic, and the website keeps the old words until then. */
export function MyProfile({ profile, email }: { profile: MyProfileDto; email: string }) {
  const { therapist, topics, edit, approvedAt, bookable, published } = profile;
  const router = useRouter();
  const { pending, run } = useAction();
  const [changing, setChanging] = useState(false);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<Failure | null>(null);
  const [message, setMessage] = useState("");

  function show() {
    setMessage("");
    setChanging(true);
    window.scrollTo({ top: 0 });
  }

  async function takeBack() {
    setError(null);
    const result = await run(() => withdrawMyProfile());
    if (!result) return;
    if (!result.ok) return setError(result.error);
    setAsking(false);
    setMessage("Taken back. Your profile stays as it is.");
    router.refresh();
  }

  if (changing) {
    return (
      <ProfileForm
        profile={profile} onCancel={() => setChanging(false)}
        onSent={(waiting) => {
          setChanging(false);
          setMessage(waiting ? "" : "Nothing is different from your profile now.");
          router.refresh();
          window.scrollTo({ top: 0 });
        }}
      />
    );
  }

  const waiting = edit?.status === "waiting";
  return (
    <div className="grid gap-5 min-[1100px]:grid-cols-[3fr_2fr] min-[1100px]:items-start">
      <div className="grid min-w-0 gap-5">
        {message && <Notice tone="success">{message}</Notice>}
        {edit && (
          <section aria-labelledby="edit" className="overflow-hidden rounded-2xl border border-[#e3cd83] bg-white">
            <div className="app-yellow px-5 py-3">
              <h2 id="edit" className="text-[1.35rem] leading-tight">{waiting ? "Waiting for the clinic" : "The clinic asked for a change"}</h2>
              {waiting
                ? <p>Sent on {dayMonth(indiaDate(edit.sentAt))}. Patients see your old profile until the clinic approves this.</p>
                : <p className="mt-1 break-words whitespace-pre-line">“{edit.note}”</p>}
            </div>
            <ProfileChanges therapist={therapist} edit={edit} topics={topics} />
            <div className="flex flex-wrap gap-3 px-5 py-4">
              <button type="button" className={waiting ? outlineButton : primaryButton} onClick={show}>{waiting ? "Change it again" : "Change it"}</button>
              <button type="button" className={outlineButton} onClick={() => { setError(null); setAsking(true); }}>Take it back</button>
            </div>
          </section>
        )}
        <Panel id="shown" title="What patients see" aside={bookable && <a className={tapLink} href={`/team#${therapist.slug}`}>Open Our team</a>}>
          <div className="flex items-center gap-5">
            <Portrait photoUrl={therapist.photoUrl} className="w-24 sm:w-28" />
            <div className="min-w-0">
              <p className="font-heading text-[1.6rem] leading-tight tracking-[-0.04em] break-words">{therapist.name}</p>
              <p className="mt-1 break-words text-muted-foreground">{therapist.title}</p>
            </div>
          </div>
          <p className="mt-4 mb-3 max-w-prose leading-relaxed break-words whitespace-pre-line">{therapist.bio}</p>
          <div className="border-t">
            <Details
              items={[
                ["Qualifications", therapist.qualifications],
                ["Registration number", therapist.registration || "Not given"],
                ["Languages", therapist.languages.join(", ")],
                ["Topics", topics.filter((t) => therapist.topicSlugs.includes(t.slug)).map((t) => t.label).join(", ") || "None"],
              ]}
            />
          </div>
          {!edit && <button type="button" className={`${primaryButton} mt-4`} onClick={show}>Change my profile</button>}
        </Panel>
      </div>
      <Panel id="clinic-sets" title="Set by the clinic">
        <Details
          items={[
            ["Fee", feeText(therapist)],
            ["Session", `${therapist.sessionMinutes} minutes`],
            ["On the website", bookable ? "Yes" : published ? "Hidden for now" : "Not yet"],
            ["Your login", <span key="login" className="break-all">{email}</span>],
          ]}
        />
        <p className="mt-2 border-t pt-4 text-muted-foreground">Ask the clinic if one of these should change.{approvedAt && ` Your last changes were approved on ${dayMonth(indiaDate(approvedAt))}.`}</p>
      </Panel>
      <Dialog open={asking} onClose={() => setAsking(false)} title="Take your changes back?" busy={pending}>
        <p>They are deleted, and your profile stays as patients see it now.</p>
        <div className="mt-4 empty:hidden"><ActionError error={error} /></div>
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" className={primaryButton} disabled={pending} onClick={takeBack}>{pending ? "One moment…" : "Take them back"}</button>
          <button type="button" className={outlineButton} disabled={pending} onClick={() => setAsking(false)}>Keep them</button>
        </div>
      </Dialog>
    </div>
  );
}

function ProfileForm({ profile: { therapist, topics, edit }, onCancel, onSent }: { profile: MyProfileDto; onCancel: () => void; onSent: (waiting: boolean) => void }) {
  const form = useRef<HTMLFormElement>(null);
  const { pending, run } = useAction();
  // Goes on from what is already waiting, or was sent back.
  const profile = useProfile(
    { ...therapist, ...edit?.draft },
    edit?.photo === "new" ? `data:image/jpeg;base64,${edit.photoBase64}` : edit?.photo === "remove" ? null : therapist.photoUrl,
  );
  const [error, setError] = useState<Failure | null>(null);
  const wrong = error?.fields ?? {};
  const shared = { profile, wrong };

  useEffect(() => {
    if (error?.fields) form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [error]);

  async function send(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const { name, title, qualifications, registration, bio, languages, topicSlugs, photo } = profile.input();
    const input: MyProfileInput = { name, title, qualifications, registration, bio, languages, topicSlugs, ...(photo !== undefined && { photo }) };
    const result = await run(() => sendMyProfile(input));
    if (!result) return;
    if (!result.ok) return setError(result.error);
    onSent(result.data.waiting);
  }

  return (
    <form ref={form} onSubmit={send} noValidate className="max-w-[46rem] space-y-5 sm:rounded-2xl sm:border sm:border-line sm:bg-white sm:p-7">
      <p className="text-muted-foreground">The clinic reads your changes first. Patients see your old profile until then.</p>
      <PhotoField profile={profile} error={wrong.photo} />
      <TextField {...shared} name="name" title="Name" />
      <TextField {...shared} name="title" title="Job title" />
      <TextField {...shared} name="qualifications" title="Qualifications" />
      <TextField {...shared} name="registration" title="Registration number (optional)" />
      <TextField {...shared} name="bio" title="About" kind="area" />
      <LanguagesField {...shared} title="Languages" />
      <TopicsField {...shared} topics={topics} />
      {!error?.fields && <ActionError error={error} />}
      <div className="flex flex-wrap gap-3">
        <button className={primaryButton} disabled={pending}>{pending ? "Sending…" : "Send to the clinic"}</button>
        <button type="button" className={outlineButton} disabled={pending} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
