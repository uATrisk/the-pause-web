import type { TopicDto } from "@/lib/contracts";
import { feeText } from "../booking/TherapistStep";
import { Portrait } from "../Portrait";
import type { Profile } from "./ProfileFields";

/** What a new therapist wrote, all in one look, so the admin reads instead of scrolling through boxes. */
export function ProfileSummary({ profile, topics }: { profile: Profile; topics: TopicDto[] }) {
  const { name, title, qualifications, registration, bio, languages, topicSlugs, sessionMinutes, ...fees } = profile.input();
  const facts = [
    ["Qualifications", qualifications],
    ["Registration", registration.trim() || "Not given"],
    ["Languages", languages.join(", ")],
    ["Topics", topics.filter((t) => topicSlugs.includes(t.slug)).map((t) => t.label).join(", ")],
    ["Sessions", `${sessionMinutes} minutes, ${feeText(fees)}`],
    ["Login email", profile.typed.email || "None"],
  ];
  return (
    <div className="rounded-2xl border border-[#7d8fa0] bg-white p-4 sm:p-5">
      <div className="flex items-center gap-4">
        <Portrait photoUrl={profile.picture} className="w-20" />
        <div className="min-w-0">
          <p className="font-heading text-2xl leading-tight tracking-[-0.04em] break-words">{name}</p>
          <p className="mt-1 break-words text-muted-foreground">{title}</p>
        </div>
      </div>
      <p className="mt-4 leading-relaxed break-words whitespace-pre-line">{bio}</p>
      <dl className="mt-4 grid gap-x-5 gap-y-2.5 sm:grid-cols-[9rem_1fr]">
        {facts.map(([what, value]) => (
          <div key={what} className="contents">
            <dt className="text-muted-foreground max-sm:-mb-2.5">{what}</dt>
            <dd className="min-w-0 break-words">{value}</dd>
          </div>
        ))}
      </dl>
      {profile.typed.email && <p className="mt-3 text-sm text-muted-foreground">The login opens their sessions and their patients’ private answers.</p>}
    </div>
  );
}
