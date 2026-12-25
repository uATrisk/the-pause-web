import type { Metadata } from "next";
import { BackLink } from "@/components/app/BackLink";
import { Empty } from "@/components/app/Empty";
import { PageHeading } from "@/components/app/PageHeading";
import { PendingLink } from "@/components/app/PendingLink";
import { happened, moved } from "@/components/app/staff/happened";
import { outlineButton, tapLink, wide } from "@/components/app/styles";
import { indiaDate, longDay, yearIfFar } from "@/lib/dates";
import { formatTime } from "@/lib/format";
import type { ActivityDto } from "@/lib/contracts";
import { getActivity, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "Record of changes · Admin · The Pause" };

const TABS = [["changes", "Changes"], ["looked", "Who looked"]] as const;

function byDay(items: ActivityDto[]) {
  const days = new Map<string, ActivityDto[]>();
  for (const item of items) {
    const day = indiaDate(item.at);
    days.set(day, [...(days.get(day) ?? []), item]);
  }
  return [...days];
}

export default async function ChangesPage({ searchParams }: PageProps<"/coordinator/changes">) {
  await requireRole("coordinator");
  const { show: asked, before } = await searchParams;
  const show = asked === "looked" ? "looked" : "changes";
  const { items, older } = await getActivity(show, typeof before === "string" ? before : undefined);
  return (
    <>
      <PageHeading wide title="Record of changes" back={<BackLink href="/coordinator/settings" name="Back to settings">Settings</BackLink>}>
        {show === "changes" ? "Who changed what, newest first. Nothing here can be deleted." : "Which staff opened patients’ details, newest first."}
      </PageHeading>
      <div className={wide}>
        <nav aria-label="What to show" className="mb-7 flex gap-7">
          {TABS.map(([key, name]) => (
            <PendingLink key={key} href={key === "changes" ? "/coordinator/changes" : `/coordinator/changes?show=${key}`} aria-current={show === key ? "page" : undefined}
              className={`relative flex min-h-11 items-center border-b-4 font-bold transition-colors duration-150 ${show === key ? "border-accent text-accent" : "border-transparent hover:text-accent"}`}>{name}</PendingLink>
          ))}
        </nav>
        {items.length === 0 && <Empty sketch="notebook" title="Nothing here yet" />}
        {byDay(items).map(([day, list]) => (
          <section key={day} aria-label={longDay(day)} className="mb-8">
            <h2 className="mb-2 text-[1.45rem]">{longDay(day)}{yearIfFar(day)}</h2>
            <div className="@container">
              <ul className="app-list desk-list divide-y">
                {list.map((item) => {
                  const more = moved(item) ?? item.detail;
                  return (
                    <li key={item.id} className={`grid grid-cols-[4.75rem_1fr] gap-x-4 py-2.5 @3xl:grid-cols-[4.75rem_1.6fr_1fr_1.1fr] @3xl:items-center ${item.link ? "app-tap" : ""}`}>
                      <span className="text-muted-foreground @max-3xl:row-span-3">{formatTime(item.at)}</span>
                      <span className="min-w-0"><strong>{happened(item.kind)}</strong>{more && <span className="block text-sm break-words text-muted-foreground first-letter:uppercase">{more}</span>}</span>
                      <span className="min-w-0 @max-3xl:col-start-2">
                        {item.link ? <PendingLink href={item.link} className={`${tapLink} app-open min-h-0! font-normal! break-words`}>{item.subject ?? "Open"}</PendingLink> : item.subject}
                      </span>
                      <span className="text-sm break-all text-muted-foreground @max-3xl:col-start-2">{item.who ?? "The website"}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>
        ))}
        {(older || before) && (
          <p className="flex flex-wrap gap-3">
            {before && <PendingLink className={outlineButton} href={show === "looked" ? "/coordinator/changes?show=looked" : "/coordinator/changes"}>Newest</PendingLink>}
            {older && <PendingLink className={outlineButton} href={`/coordinator/changes?${show === "looked" ? "show=looked&" : ""}before=${encodeURIComponent(older)}`}>Older</PendingLink>}
          </p>
        )}
      </div>
    </>
  );
}
