import type { Metadata } from "next";
import { PageHeading } from "@/components/app/PageHeading";
import { MyProfile } from "@/components/app/staff/MyProfile";
import { wide } from "@/components/app/styles";
import { getMyProfile, requireRole } from "@/server/queries";

export const metadata: Metadata = { title: "My profile · The Pause" };

export default async function MyProfilePage() {
  const me = await requireRole("clinician");
  const profile = await getMyProfile();
  return (
    <>
      <PageHeading wide title="My profile" />
      <div className={`${wide} pb-10 sm:pt-3`}><MyProfile profile={profile} email={me.email} /></div>
    </>
  );
}
