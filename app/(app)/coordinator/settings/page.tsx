import type { Metadata } from "next";
import { PageHeading } from "@/components/app/PageHeading";
import { ContactForm, HoursForm, RuleForm, TopicsForm } from "@/components/app/staff/SettingsForms";
import { wide } from "@/components/app/styles";
import { getClinic, getStaffTopics, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "Settings · Admin · The Pause" };

export default async function SettingsPage() {
  await requireRole("coordinator");
  const [clinic, topics] = await Promise.all([getClinic(), getStaffTopics()]);
  return (
    <>
      <PageHeading wide title="Settings">What the website, the emails and the booking say about the clinic.</PageHeading>
      <div className={`${wide} grid gap-5 pb-10 sm:pt-3 min-[1100px]:grid-cols-2 min-[1100px]:items-start`}>
        <div className="grid min-w-0 gap-5">
          <ContactForm clinic={clinic} />
          <HoursForm clinic={clinic} />
        </div>
        <div className="grid min-w-0 gap-5">
          <RuleForm clinic={clinic} />
          <TopicsForm topics={topics} />
        </div>
      </div>
    </>
  );
}
