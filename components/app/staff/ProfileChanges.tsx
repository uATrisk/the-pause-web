import type { ReactNode } from "react";
import type { ProfileEditDto, TherapistDto, TopicDto } from "@/lib/contracts";
import { Portrait } from "../Portrait";

type Row = { name: string; now: ReactNode; next: ReactNode };

/** What a therapist wants to change, each thing as it is now beside how it would be. */
export function ProfileChanges({ therapist, edit, topics }: { therapist: TherapistDto; edit: ProfileEditDto; topics: TopicDto[] }) {
  const { draft } = edit;
  const labels = (slugs: string[]) => topics.filter((t) => slugs.includes(t.slug)).map((t) => t.label).join(", ") || "None";
  const rows: Row[] = [];
  if (edit.photo !== "keep") {
    rows.push({
      name: "Photo", now: <Portrait photoUrl={therapist.photoUrl} className="w-24" />,
      next: <Portrait photoUrl={edit.photoBase64 && `data:image/jpeg;base64,${edit.photoBase64}`} className="w-24" />,
    });
  }
  const text = (name: string, now: string | null, next: string | undefined) => next !== undefined && rows.push({ name, now: now || "Empty", next: next || "Empty" });
  text("Name", therapist.name, draft.name);
  text("Job title", therapist.title, draft.title);
  text("Qualifications", therapist.qualifications, draft.qualifications);
  text("Registration number", therapist.registration, draft.registration);
  text("About", therapist.bio, draft.bio);
  if (draft.languages) rows.push({ name: "Languages", now: therapist.languages.join(", "), next: draft.languages.join(", ") });
  if (draft.topicSlugs) rows.push({ name: "Topics", now: labels(therapist.topicSlugs), next: labels(draft.topicSlugs) });
  return (
    <dl className="divide-y border-y">
      {rows.map(({ name, now, next }) => (
        <div key={name} className="grid gap-x-6 gap-y-2 px-5 py-3.5 sm:grid-cols-2">
          <dt className="font-bold sm:col-span-2">{name}</dt>
          <dd className="min-w-0 break-words whitespace-pre-line text-muted-foreground"><span className="block text-sm">Now</span>{now}</dd>
          <dd className="min-w-0 break-words whitespace-pre-line"><span className="block text-sm text-muted-foreground">New</span>{next}</dd>
        </div>
      ))}
    </dl>
  );
}
