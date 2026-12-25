import type { TopicDto } from "@/lib/contracts";
import { feeText } from "@/lib/format";
import { Details } from "../Details";
import { Portrait } from "../Portrait";
import type { Profile } from "./ProfileFields";

/** What a new therapist wrote, all in one look, so the admin reads instead of scrolling through boxes. */
export function ProfileSummary({ profile, topics }: { profile: Profile; topics: TopicDto[] }) {
  const { name, title, qualifications, registration, bio, languages, topicSlugs, sessionMinutes, ...fees } = profile.input();
  const facts: [string, string][] = [
    ["Qualifications", qualifications],
    ["Registration", registration.trim() || "Not given"],
    ["Languages", languages.join(", ")],
    ["Topics", topics.filter((t) => topicSlugs.includes(t.slug)).map((t) => t.label).join(", ")],
    ["Sessions", `${sessionMinutes} minutes, ${feeText(fees)}`],
    ["Login email", profile.typed.email || "None"],
  ];
  return (
    <div className="desk-part pt-5!">
      <div className="flex items-center gap-4">
        <Portrait photoUrl={profile.picture} className="w-20" />
        <div className="min-w-0">
          <p className="font-heading text-2xl leading-tight tracking-[-0.04em] break-words">{name}</p>
          <p className="mt-1 break-words text-muted-foreground">{title}</p>
        </div>
      </div>
      <p className="mt-4 leading-relaxed break-words whitespace-pre-line">{bio}</p>
      <div className="mt-4"><Details items={facts} /></div>
      {profile.typed.email && <p className="mt-3 text-sm text-muted-foreground">The login opens their sessions and their patients’ private answers.</p>}
    </div>
  );
}
