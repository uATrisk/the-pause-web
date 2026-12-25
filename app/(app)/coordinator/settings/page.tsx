import type { Metadata } from "next";
import { PageHeading } from "@/components/app/PageHeading";
import { PendingLink } from "@/components/app/PendingLink";
import { ContactForm, HoursForm, RuleForm } from "@/components/app/staff/SettingsForms";
import { TopicsForm } from "@/components/app/staff/TopicsForm";
import { tapLink, wide } from "@/components/app/styles";
import { getClinic, getStaffTopics, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "Settings · Admin · The Pause" };

export default async function SettingsPage() {
  await requireRole("coordinator");
  const [clinic, topics] = await Promise.all([getClinic(), getStaffTopics()]);
  return (
    <>
      <PageHeading wide title="Settings">What the website, the emails and the booking say about the clinic.</PageHeading>
      <div className={`${wide} grid gap-x-12 gap-y-9 min-[1100px]:grid-cols-2 min-[1100px]:items-start`}>
        <div className="grid min-w-0 gap-9">
          <ContactForm clinic={clinic} />
          <HoursForm clinic={clinic} />
        </div>
        <div className="grid min-w-0 gap-9">
          <RuleForm clinic={clinic} />
          <TopicsForm topics={topics} ownWords={clinic.ownWords} />
          <section aria-labelledby="record" className="desk-part">
            <h2 id="record" className="text-[1.6rem] leading-tight">Record of changes</h2>
            <p className="mt-1.5 text-muted-foreground">Who changed what, and which staff opened patients’ details.</p>
            <PendingLink href="/coordinator/changes" className={tapLink}>See the record</PendingLink>
          </section>
        </div>
      </div>
    </>
  );
}
