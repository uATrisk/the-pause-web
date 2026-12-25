import type { Metadata } from "next";
import { Empty } from "@/components/app/Empty";
import { PageHeading } from "@/components/app/PageHeading";
import { PendingLink } from "@/components/app/PendingLink";
import { Portrait } from "@/components/app/Portrait";
import { Applications } from "@/components/app/staff/Applications";
import { InviteTherapist } from "@/components/app/staff/InviteTherapist";
import { TherapistTag } from "@/components/app/staff/TherapistTag";
import { inRow, outlineButton, tapLink, wide } from "@/components/app/styles";
import { indiaDate, indiaToday, shortDay } from "@/lib/dates";
import { feeText, formatTime } from "@/lib/format";
import { getApplications, getOverview, getStaffTherapists, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "Therapists · Admin · The Pause" };

export default async function TherapistsPage() {
  await requireRole("coordinator");
  const [{ therapists }, applications, { editsWaiting: edits, therapists: ahead }] = await Promise.all([getStaffTherapists(), getApplications(), getOverview()]);
  const today = indiaToday();
  const nextFree = (id: string) => {
    const at = ahead.find((t) => t.id === id)?.nextFree;
    return at && `Next free ${indiaDate(at) === today ? "today" : shortDay(indiaDate(at))}, ${formatTime(at)}`;
  };
  return (
    <>
      <PageHeading
        wide title="Therapists"
        actions={<>
          <PendingLink href="/coordinator/therapists/new" className={`${outlineButton} ${inRow} max-sm:flex-1 max-sm:px-3!`}>Add one yourself</PendingLink>
          <InviteTherapist />
        </>}
      />
      <div className={wide}>
        <Applications rows={applications} />
        {therapists.length === 0 ? (
          <Empty sketch="chair" title="No therapists yet" />
        ) : (
          <div className="@container">
            <ul className="app-list desk-list divide-y">
              {therapists.map((t) => (
                <li key={t.id} className="app-tap grid grid-cols-[3.5rem_1fr] items-center gap-x-4 py-3 @4xl:grid-cols-[3.5rem_1.5fr_1.2fr_1fr_1.2fr]">
                  <Portrait photoUrl={t.photoUrl} className="w-14 rounded-lg!" />
                  <span className="min-w-0">
                    <PendingLink href={`/coordinator/therapists/${t.id}`} className={`${tapLink} app-open min-h-0! text-[1.05rem] break-words`}>{t.name}</PendingLink>
                    <span className="block text-sm text-muted-foreground">{t.title}</span>
                    {edits.some((e) => e.therapistId === t.id) && <strong className="block text-sm">Changed profile to check</strong>}
                    {nextFree(t.id) && <span className="block text-sm text-muted-foreground @4xl:hidden">{nextFree(t.id)}</span>}
                    <span className="text-sm @4xl:hidden"><TherapistTag therapist={t} /></span>
                  </span>
                  <span className="@max-4xl:hidden">{feeText(t)}</span>
                  <span className="@max-4xl:hidden">
                    {t.upcomingSessions === 0 ? "Nothing booked" : t.upcomingSessions === 1 ? "1 session to come" : `${t.upcomingSessions} sessions to come`}
                    {nextFree(t.id) && <span className="block text-sm text-muted-foreground">{nextFree(t.id)}</span>}
                  </span>
                  <span className="@max-4xl:hidden">{t.bookable && !t.isDemo && t.hasTimes ? <span className="text-muted-foreground">On the website</span> : <TherapistTag therapist={t} />}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </>
  );
}
