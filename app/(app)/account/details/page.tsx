import type { Metadata } from "next";
import { ProfileCard } from "@/components/app/account/ProfileCard";
import { BackLink } from "@/components/app/BackLink";
import { PageHeading } from "@/components/app/PageHeading";
import { PendingLink } from "@/components/app/PendingLink";
import { narrow, tapLink } from "@/components/app/styles";
import { requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "This is you · My details at The Pause" };

export default async function DetailsPage() {
  const me = await requireRole("patient");
  return (
    <>
      <PageHeading title="My details" back={<BackLink href="/account" name="Back to my profile">My profile</BackLink>}>How the clinic knows you.</PageHeading>
      <div className={`${narrow} pb-14 sm:pt-1`}>
        <PendingLink href="/account" className={`${tapLink} mb-3 max-sm:hidden`}>Back to my profile</PendingLink>
        <ProfileCard fullName={me.fullName} phone={me.phone} email={me.email} />
      </div>
    </>
  );
}
